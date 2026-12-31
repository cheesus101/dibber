import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { buildCourseMap, contentDir, parseContent } from './src/content/read.ts';
import type { Course, Lesson } from './src/content/schema.ts';

const root = import.meta.dirname;
const pyodideDir = resolve(root, 'node_modules/pyodide');
const pyodideVersion = JSON.parse(readFileSync(`${pyodideDir}/package.json`, 'utf8')).version as string;
const pyodideFiles = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
/** The files Python fetches itself while starting, for the loading bar. */
const pyodideBytes = ['pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']
  .map((file) => statSync(`${pyodideDir}/${file}`).size)
  .reduce((a, b) => a + b);

/** Checks each lesson against the schema and turns it into a module. */
function content(): Plugin {
  return {
    name: 'dibber-content',
    transform(source, id) {
      if (!id.endsWith('.yaml')) return null;
      let data: unknown = parseContent(id, source);
      if (id.endsWith('course.yaml')) {
        data = buildCourseMap(data as Course, (lesson) => {
          const file = resolve(contentDir, `lessons/${lesson}.yaml`);
          this.addWatchFile(file);
          return parseContent(file) as Lesson;
        });
      }
      return { code: `export default ${JSON.stringify(data)}`, map: null };
    },
  };
}

/** Ships Python with the app, so nothing depends on an outside service. */
function python(): Plugin {
  const types: Record<string, string> = { mjs: 'text/javascript', wasm: 'application/wasm', zip: 'application/zip', json: 'application/json' };
  return {
    name: 'dibber-python',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const file = pyodideFiles.find((name) => request.url?.split('?')[0]?.endsWith(`/pyodide/${pyodideVersion}/${name}`));
        if (!file) return next();
        response.setHeader('Content-Type', types[file.split('.').pop()!]!);
        createReadStream(`${pyodideDir}/${file}`).pipe(response);
      });
    },
    generateBundle() {
      for (const file of pyodideFiles) {
        this.emitFile({ type: 'asset', fileName: `pyodide/${pyodideVersion}/${file}`, source: readFileSync(`${pyodideDir}/${file}`) });
      }
    },
  };
}

/** Writes the service worker with the list of files it should keep. */
function offline(): Plugin {
  return {
    name: 'dibber-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((name) => !name.startsWith('pyodide/') && !name.endsWith('.html'));
      const source = readFileSync(resolve(root, 'src/sw.js'), 'utf8');
      const version = createHash('sha256').update(files.join() + source).digest('hex').slice(0, 10);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: source.replace('__VERSION__', version).replace("'__FILES__'", files.map((name) => JSON.stringify(name)).join(', ')),
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), content(), python(), offline()],
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 700 },
  define: {
    __PYODIDE_VERSION__: JSON.stringify(pyodideVersion),
    __PYODIDE_BYTES__: pyodideBytes,
    __PYODIDE_FILES__: JSON.stringify(pyodideFiles),
  },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 60_000 },
} as Parameters<typeof defineConfig>[0]);
