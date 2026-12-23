// What the router reads of `import.meta.env`, which Vite replaces in the
// application's build. Written literally, so that Vite (and Vitest) see it.
interface ImportMetaEnv {
  readonly DEV?: boolean;
}

interface ImportMeta {
  readonly env?: ImportMetaEnv;
}
