// The typecheck reads the tests and the plain-TypeScript utilities, never the
// components: they are single-file components, and tsc has no loader for one.
// A test that mounts a component still has to name it, so the import is
// declared here rather than the component typed.
declare module '*.vue' {
  import type { DefineComponent } from 'vue';

  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}
