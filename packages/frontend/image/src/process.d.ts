// The Image component reads `process.env.NODE_ENV`, which bundlers (Vite,
// webpack, ...) replace at build time. This package targets the browser and
// does not load Node's types, so declare just that one field.
declare const process: { env: { NODE_ENV?: string } };
