"""Runs a learner's program and reports what it did.

The same file runs in the browser's worker and in the automated tests, so what
the tests prove is what the learner gets.
"""

import ast
import builtins
import contextlib
import io
import json
import linecache
import math
import sys
import time
import traceback
import types

FILE = "program.py"
OUTPUT_LIMIT = 20_000
TRACE_LIMIT = 2_000

# The worker replaces this so output can be shown even if the program never ends.
# It is called with None when a run starts, then with each new piece of output.
emit = None
SEND_AT_ONCE = 200


class Output(io.TextIOBase):
    def __init__(self):
        self.text = ""
        self.sent = 0
        self.writes = 0
        self.last = time.monotonic()
        if emit:
            emit(None)

    def writable(self):
        return True

    def write(self, text):
        if len(self.text) < OUTPUT_LIMIT:
            self.text += text
            if len(self.text) >= OUTPUT_LIMIT:
                self.text = self.text[:OUTPUT_LIMIT] + "\n[Output cut short: there was too much to show.]\n"
            # Send the first pieces straight away, in case the program gets stuck
            # without printing again. After that, send in batches.
            self.writes += 1
            now = time.monotonic()
            full = len(self.text) >= OUTPUT_LIMIT
            if emit and (self.writes <= SEND_AT_ONCE or full or now - self.last > 0.1):
                emit(self.text[self.sent:])
                self.sent = len(self.text)
                self.last = now
        return len(text)


def apply_given(tree, given):
    """Swap in new starting values straight after each name is first set."""
    waiting = dict(given)
    body = []
    for statement in tree.body:
        body.append(statement)
        if isinstance(statement, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            continue
        stored = [n.id for n in ast.walk(statement) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store)]
        for name in dict.fromkeys(stored):
            if name in waiting:
                swap = ast.parse(f"{name} = {waiting.pop(name)!r}").body[0]
                for node in ast.walk(swap):
                    if hasattr(node, "lineno"):
                        ast.copy_location(node, statement)
                body.append(swap)
    tree.body = body
    return list(waiting)


def describe_error(error):
    tb = error.__traceback__
    while tb and tb.tb_frame.f_code.co_filename != FILE:
        tb = tb.tb_next
    if isinstance(error, SyntaxError) and error.filename == FILE:
        line = error.lineno
    else:
        line = None
        here = tb
        while here:
            if here.tb_frame.f_code.co_filename == FILE:
                line = here.tb_lineno
            here = here.tb_next
    return {
        "type": type(error).__name__,
        "message": str(error.msg if isinstance(error, SyntaxError) else error),
        "line": line,
        "traceback": "".join(traceback.format_exception(type(error), error, tb)).rstrip(),
    }


def show(value):
    try:
        text = repr(value)
    except Exception:
        text = f"<{type(value).__name__}>"
    return {"text": text if len(text) <= 120 else text[:117] + "...", "type": type(value).__name__}


def visible(names):
    return {
        name: value
        for name, value in names.items()
        if not name.startswith("__") and not isinstance(value, types.ModuleType)
    }


def plain(value):
    return value is None or isinstance(value, (bool, int, float, str))


def execute(code, given=None, inputs=None, tracer=None, then=None, extras=None):
    """Run a program in a clean namespace. `then` is evaluated afterwards."""
    out = Output()
    names = {"__name__": "__main__", "__builtins__": builtins, **(extras or {})}
    result = {"error": None, "unassigned": [], "value": None}
    queue = list(inputs or [])

    def fake_input(prompt=""):
        out.write(str(prompt))
        if not queue:
            raise EOFError("the program asked for input, but there was none left")
        reply = queue.pop(0)
        out.write(reply + "\n")
        return reply

    lines = code.splitlines(keepends=True)
    linecache.cache[FILE] = (len(code), None, lines, FILE)
    real_input, builtins.input = builtins.input, fake_input
    try:
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            tree = ast.parse(code, FILE)
            if given:
                result["unassigned"] = apply_given(tree, given)
            compiled = compile(tree, FILE, "exec", dont_inherit=True)
            if tracer:
                sys.settrace(tracer(out))
            try:
                exec(compiled, names)
            finally:
                sys.settrace(None)
            if then:
                result["value"] = eval(then, names)
    except SystemExit:
        pass
    except BaseException as error:
        result["error"] = describe_error(error)
    finally:
        builtins.input = real_input
    result["output"] = out.text
    result["names"] = names
    return result


def same_value(got, want):
    if isinstance(got, bool) or isinstance(want, bool):
        return isinstance(got, bool) and isinstance(want, bool) and got == want
    if isinstance(want, (int, float)):
        return isinstance(got, (int, float)) and math.isclose(got, want, rel_tol=1e-9, abs_tol=1e-9)
    if isinstance(want, list):
        return isinstance(got, list) and len(got) == len(want) and all(map(same_value, got, want))
    if isinstance(want, dict):
        return isinstance(got, dict) and got.keys() == want.keys() and all(same_value(got[k], want[k]) for k in want)
    return got == want


def same_output(got, want, exact):
    got_lines = [line.rstrip() for line in got.rstrip().split("\n")]
    want_lines = [line.rstrip() for line in want.rstrip().split("\n")]
    if exact or got_lines == want_lines:
        return got_lines == want_lines

    def same_word(a, b):
        if a == b:
            return True
        try:
            return math.isclose(float(a), float(b), rel_tol=1e-9, abs_tol=1e-9)
        except ValueError:
            return False

    if len(got_lines) != len(want_lines):
        return False
    for got_line, want_line in zip(got_lines, want_lines):
        a, b = got_line.split(), want_line.split()
        if len(a) != len(b) or not all(map(same_word, a, b)):
            return False
    return True


def run_test(code, test):
    given = test.get("given") or {}
    result = execute(code, given=given, inputs=test.get("inputs"), then=test.get("call"))
    names = visible(result.pop("names"))
    value = result.pop("value")
    problems = []
    if result["error"]:
        problems.append({"kind": "error"})
    else:
        for name in result["unassigned"]:
            problems.append({"kind": "unassigned", "name": name})
        for name, want in (test.get("vars") or {}).items():
            if name not in names:
                problems.append({"kind": "missing", "name": name})
            elif not same_value(names[name], want):
                problems.append({"kind": "variable", "name": name, "got": show(names[name])["text"], "want": repr(want)})
        if "call" in test and not same_value(value, test["returns"]):
            problems.append({"kind": "returned", "call": test["call"], "got": show(value)["text"], "want": repr(test["returns"])})
        if "output" in test and not same_output(result["output"], test["output"], test.get("exact", False)):
            problems.append({"kind": "output", "got": result["output"], "want": test["output"]})
    result["values"] = {name: v for name, v in names.items() if plain(v)}
    result["problems"] = problems
    result["passed"] = not problems
    return result


def run_trace(code, inputs):
    """Record the state just before every line, plus the state at the end."""
    moments = []

    def snapshot(frame, out, line):
        frames = []
        while frame and frame.f_code.co_filename == FILE:
            name = frame.f_code.co_name
            frames.append({
                "name": None if name == "<module>" else name,
                "vars": {k: show(v) for k, v in visible(frame.f_locals).items()},
            })
            frame = frame.f_back
        moments.append({"line": line, "frames": frames[::-1], "output": out.text})

    def make(out):
        def tracer(frame, event, _arg):
            if frame.f_code.co_filename != FILE:
                return None
            if event == "line" and len(moments) < TRACE_LIMIT:
                snapshot(frame, out, frame.f_lineno)
            elif event == "return" and frame.f_code.co_name == "<module>":
                snapshot(frame, out, None)
            return tracer
        return tracer

    result = execute(code, inputs=inputs, tracer=make)
    return {"moments": moments, "error": result["error"], "output": result["output"]}


# Grid puzzles. A plot is drawn with characters: > < ^ v is Dibber and the way it
# faces, # is a rock, o is a spot to plant, and anything else is bare soil.
FACING = "^>v<"
AHEAD = ((0, -1), (1, 0), (0, 1), (-1, 0))
BATTERY = 400


class Halt(BaseException):
    """Ends a grid program early. The message says why."""


def run_plot(code, plot):
    rows = plot.split("\n")
    marked = {(x, y) for y, row in enumerate(rows) for x, cell in enumerate(row) if cell == "o"}
    x, y, facing = next((x, y, FACING.index(c)) for y, row in enumerate(rows) for x, c in enumerate(row) if c in FACING)
    planted = set()
    frames = []

    def note(did):
        frame = sys._getframe()
        while frame and frame.f_code.co_filename != FILE:
            frame = frame.f_back
        frames.append({"x": x, "y": y, "facing": facing, "did": did, "line": frame.f_lineno if frame else None})
        if len(frames) > BATTERY:
            raise Halt("battery")

    def in_the_way():
        ahead_x, ahead_y = x + AHEAD[facing][0], y + AHEAD[facing][1]
        if not (0 <= ahead_y < len(rows) and 0 <= ahead_x < len(rows[0])):
            return "edge"
        return "rock" if rows[ahead_y][ahead_x] == "#" else None

    def forward():
        nonlocal x, y
        if thing := in_the_way():
            note("bump")
            raise Halt(thing)
        x, y = x + AHEAD[facing][0], y + AHEAD[facing][1]
        note("move")

    def turn(by):
        nonlocal facing
        facing = (facing + by) % 4
        note("turn")

    def left():
        turn(-1)

    def right():
        turn(1)

    def plant():
        planted.add((x, y))
        note("plant")

    def on_spot():
        return (x, y) in marked

    def blocked():
        return in_the_way() is not None

    start = {"x": x, "y": y, "facing": facing, "did": "start", "line": None}
    skills = {f.__name__: f for f in (forward, left, right, plant, on_spot, blocked)}
    result = execute(code, extras=skills)
    error, halted = result["error"], None
    if error and error["type"] == "Halt":
        halted, error = {"by": error["message"], "line": error["line"]}, None
    missed, stray = len(marked - planted), len(planted - marked)
    return {
        "frames": [start, *frames],
        "error": error,
        "halted": halted,
        "missed": missed,
        "stray": stray,
        "output": result["output"],
        "passed": not (error or halted or missed or stray),
    }


def handle(request):
    request = json.loads(request)
    code = request["code"]
    if request["kind"] == "run":
        result = execute(code, inputs=request.get("inputs"))
        reply = {"output": result["output"], "error": result["error"]}
    elif request["kind"] == "test":
        reply = {"results": [run_test(code, test) for test in request["tests"]]}
    elif request["kind"] == "grid":
        reply = {"plots": [run_plot(code, plot) for plot in request["plots"]]}
    else:
        reply = run_trace(code, request.get("inputs"))
    return json.dumps(reply)
