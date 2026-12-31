# Dibber

A personal web app for learning Python through short interactive problems. You
try something first, then find out why it worked. Real Python runs in the
browser, so there's no server and no account.

**If you're here to learn, don't read `content/lessons`.** The answers are in there.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev
```

## Check it

```sh
npm test            # every lesson and the marking, in real Python
npm run build       # type-check and build into dist/
npm run test:e2e    # browser tests at phone and laptop sizes (needs a build first)
```

Pushing to `main` runs all of these on GitHub, then publishes to GitHub Pages if
they pass.

## Your progress

Progress stays in the browser you use. It is never sent anywhere.

## Built with

[Pyodide](https://pyodide.org), [CodeMirror](https://codemirror.net),
[React](https://react.dev) and [Vite](https://vite.dev). The typefaces are
Gabarito and Atkinson Hyperlegible, both under the SIL Open Font Licence.
