# Dibber

A web app that teaches one person Python through short interactive problems.
React, TypeScript and Vite. Static build, no backend, no accounts.

**The owner of this repository is the student.** Never reveal exercise answers in
messages, commit messages, pull requests or screenshots sent to them. Talk about
steps by type or position ("the third step"), not by solution.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Run the app locally |
| `npm test` | Check every lesson and the marking against real Python (about 15 s) |
| `npm run build` | Type-check, check content against the schema, build to `dist/` |
| `npm run test:e2e` | Browser tests against the build. Run `npm run build` first |
| `npm run pictures` | Screenshot every screen into `pictures/`, for looking over by eye |
| `npm run check` | All of the above except pictures |
| `npm run icons` | Remake the home-screen icons from `public/icon.svg` |

Playwright is pinned to the version whose browser is installed in the cloud
environment. Add `--project=phone` (or `desktop`, `small-phone`) to run part of
the suite. `iphone` uses Safari's engine and only runs on GitHub.

## The student

New to Python, comfortable with logic and maths. Wants to write useful scripts
and automate tasks: files and folders, spreadsheets and CSVs, web data. Has
15 minutes a day, on a phone and a laptop.

The phone is Android, so check Chrome at phone size first. Keep Safari working too.

The owner wants their email address kept private. Never put it in a
commit, a file or anything else on GitHub.

## Teaching rules

1. Problem first, explanation second. `prompt` never teaches the answer.
   `explain` appears only after success.
2. One new idea per lesson. 5–10 minutes, 6–10 steps.
3. At most 60 words per step, counting `prompt`, any questions and `explain`.
   At most 40 per feedback message or hint. Code lines at most 40 characters.
4. At least 4 exercise types per lesson, ending with the learner writing code.
5. Wrong answers get feedback on the likely misconception. Say what the learner
   probably thought and point at what to look at. Don't give the answer.
6. Three hints: `nudge` (where to look), `clue` (what's going on), `worked`
   (talks through it, and the app shows the solution).
7. Accept any correct solution. Mark what a program does, never how it's written.
8. Support fades. Units 1–3 mostly predict, step and arrange. Units 4–7 fill, fix
   and write. From unit 8, mostly a blank editor.
9. Each unit ends with a small practical project.
10. Use the student's world for examples: files, storage, rows, downloads.
11. Put one real trick in each lesson, about the middle, with straightforward steps
    either side. The student asked for more of these after lesson one. It should
    catch a wrong idea people really have, never hinge on careful reading alone.
12. Don't use something that hasn't been taught. If a step needs a new symbol,
    say what it means in the prompt.

UK English. Plain and warm, no exclamation marks, no jargon without a reason.
No leagues, lives, guilt or nagging. A simple streak only. All branding, artwork
and lesson content must be original.

## Lesson format

One YAML file per lesson in `content/lessons/<id>.yaml`. Add its id to a unit in
`content/course.yaml`, and any new concept tag to `concepts`. No app code changes.
`src/content/schema.ts` defines the format and explains every field.

Every step has `id`, `type`, `concept`, `prompt`, `explain` and `hints`, plus:

| `type` | Also needs |
|---|---|
| `predict` | `code`, `answer`, `misconceptions`. `choices` for multiple choice, otherwise typed |
| `trace` | `code`, `asks` (a `line`, a `variable` or its output, a `question`, `misconceptions`) |
| `arrange` | `lines` in a working order, shuffled `start`, `alsoWorks`, `tests`, `misconceptions` |
| `fill` | `template` with `[[gaps]]`, two or more `solutions`, `tests`, `misconceptions` |
| `fix`, `write` | `starter`, two or more `solutions`, `tests`, `misconceptions` |
| `grid` | `skills`, one to three `plots`, two or more `solutions`, `misconceptions`. `room` limits the lines |

A **grid** step guides Dibber round a plot. Each plot is drawn in characters: `.` bare,
`#` rock, `o` a spot to plant, and one of `< > ^ v` for Dibber and the way it faces.
`skills` lists the instructions it knows (`src/content/skills.ts`). It passes when every
spot is planted, nothing else is, and Dibber never hits anything, on every plot. If
there's a `room` limit, the prompt has to say how many lines.

A **project** is a lesson with `kind: project`: 3–8 steps, 10–20 minutes, and always the
last in its unit. A `write` step with `continues: true` starts from the learner's own
program from the step before, so a project grows into one real program.

On a phone, any `` `code` `` in a prompt becomes a button that types it. So put names
and text the learner must reproduce in backticks, and never put an answer there.

Text allows `` `code` ``, `**bold**` and `*emphasis*` only.

**Tests** check `output`, `vars`, or `call` with `returns`. Give every code step
except `arrange` a second test with `given`, which swaps the starting values.
That catches results typed in by hand. Output is compared by value, so `30` and
`30.0` match. Set `exact: true` when formatting is the point.

**Misconceptions** on code steps have `when` (any of `error`, `message`, `output`,
`vars`, `code`, or `stopped` for a program that never ends), `say`, and an `example`
attempt. Grid steps also have `halted` (`rock`, `edge` or `battery`), `missed` and
`stray`. The first match wins, so put specific ones first. `code` is a pattern, for telling mistakes apart only. Never
use it to reject something that works.

`npm test` proves that references pass, unmodified starters fail, each example
gets its own message, stated answers match real Python, and hand-typed results
are rejected. It also checks the word limits, and that right answers are spread evenly
among the choices.

Look at every example by asking “is this really wrong?” If `npm test` says an example
passes, the program works, so change the example and never the marking.

## How it fits together

- `src/python/runner.py` runs and tests programs. The browser worker and the
  tests both use it, so they always agree. Both end a program that runs too long.
- `src/python/client.ts` owns the worker. A program over 5 seconds is stopped by
  ending the worker and starting another. Don't use SharedArrayBuffer: it needs
  server headers GitHub Pages can't send.
- `src/engine/` decides if an attempt is right and what to say. No React in here.
- `src/steps/` has one component per kind of exercise. `StepFrame` holds the
  shared prompt, hints, feedback and buttons.
- `src/progress/log.ts` keeps a list of events in the browser. Never change what
  an existing event means: people's saved progress depends on it. Everything
  shown on the map (`summary.ts`) is worked out from that list.
- The address holds the open lesson (`#names-for-values`), so the phone's back
  button returns to the map.
- `src/sw.js` makes it work offline. Python ships with the app from
  `node_modules/pyodide`, never from an outside service.
- The app is served from a subfolder on GitHub Pages, so use relative URLs.

`input()` can't wait for typing, because the worker can't pause. Tests supply
`inputs` in advance.

## Before saying a stage is done

Run `npm run check`, then `npm run pictures` and look at the results at phone and
laptop sizes, in light and dark.

## Build order

1. ~~One polished lesson on variables.~~ Done. The student found the difficulty about
   right, liked the trick question in the middle, and wanted less copying out by
   hand on the phone.
2. ~~Course map, progress saving with JSON export and import, streak.~~ Done.
3. ~~The rest of units 1–3, with the grid puzzles.~~ Built. **Waiting for the student's
   feedback on difficulty. Don't start stage 4 before that.**
4. Spaced repetition, then the remaining units.

Agreed changes to the original brief: modules come before files, and error
messages are explained from lesson one, so unit 8 is about debugging
methodically. From the files unit on, projects can be downloaded as `.py` files
to run on a laptop.

Left out for now: AI tutor, payments, social features.
