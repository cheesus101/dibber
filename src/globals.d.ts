declare const __PYODIDE_VERSION__: string;
declare const __PYODIDE_BYTES__: number;
declare const __PYODIDE_FILES__: string[];

declare module '*.py?raw' {
  const source: string;
  export default source;
}
declare module '*.yaml' {
  const data: unknown;
  export default data;
}
