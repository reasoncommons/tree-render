// web/shims/url.js: node:url for the browser build. import.meta.url is empty in the bundle, so fileURLToPath ignores
// its argument and returns a stable made-up path (only used to find fonts/, which fs.js looks up by file name).
export const fileURLToPath = () => '/tree-render/skills/tree-render/render/src/module.js';
export const pathToFileURL = (p) => new URL('file://' + p);
export default { fileURLToPath, pathToFileURL };
