## Unreleased

### Bug Fixes

- a selector that returns a new object or a new array at each call, such as `useStore((state) => ({ toggle: state.toggle }))`, no longer renders without end (React error 185, "The result of getServerSnapshot should be cached"), in the browser and during hydration

### Performance

- a component no longer renders again when its selector returns an array or a plain object whose entries are the same as before (shallow comparison). A nested value changed in place is therefore not seen by such a selector: return a new value from `set()`

## 1.0.1 (2026-02-06)

fix: solve ERR_UNSUPPORTED_DIR_IMPORT #120

## 1.0.0 (2026-01-03)

Introduction of Kurama, a state manager library used in any React application.

It provides features like:

- Store creation via `createStore` utility function by defining `state` and `actions` in a Zustand way
- Support for middleware like `logger`, `persist` and `compose`

## 1.0.0-beta.0 (2026-01-03)
