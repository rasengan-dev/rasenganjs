import { describe, it, expect } from 'vitest';
import { handleSpaModeRequest } from '../../server/dev/handlers.js';

describe('handleSpaModeRequest', () => {
  it('renders the template via the module runner and returns a 200 HTML Response', async () => {
    const Template = ({ Head, Body }: any) => (
      <html>
        <Head />
        <Body />
      </html>
    );

    const fakeRunner = {
      import: async (_path: string) => ({ default: Template }),
    } as any;

    const response = await handleSpaModeRequest(fakeRunner, {
      rootPath: '/app',
      __dirname: '/pkg',
      config: {} as any,
    });

    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<html>');
  });
});
