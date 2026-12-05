// web/shims/empty.js: stands in for scripts/png.js and png-resvg.js (Chrome / resvg PNG drawing) in the browser build;
// the page draws PNGs itself (app.js), so the render path is always called with png: false.
export {};
