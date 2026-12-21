import { describe, expect, it } from 'vitest';

// Placeholder until ticket 02 of RFC-0018 moves the route model here:
// checks that every entry point loads.
describe('@rasenganjs/router entry points', () => {
  it.each(['index', 'react', 'client', 'server', 'vite', 'turbo-stream'])(
    '%s loads',
    async (entry) => {
      const module = await import(`../${entry}.ts`);
      expect(module).toBeTypeOf('object');
    }
  );
});
