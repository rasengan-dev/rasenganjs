import { describe, it, expect } from 'vitest';
import {
  isStaticRedirectFromConfig,
  generateRandomPort,
} from '../../../server/dev/utils.js';

function req(url: string, headers: Record<string, string> = {}) {
  return new Request(url, { headers });
}

describe('isStaticRedirectFromConfig', () => {
  it('matches a redirect whose source is the exact pathname + search', async () => {
    const redirects = [{ source: '/old', destination: '/new' }];
    await expect(
      isStaticRedirectFromConfig(req('http://x/old'), redirects)
    ).resolves.toBe(true);
  });

  it('matches including the query string, mirroring req.originalUrl', async () => {
    const redirects = [{ source: '/old?ref=x', destination: '/new' }];
    await expect(
      isStaticRedirectFromConfig(req('http://x/old?ref=x'), redirects)
    ).resolves.toBe(true);
  });

  it('does not match a different path', async () => {
    const redirects = [{ source: '/old', destination: '/new' }];
    await expect(
      isStaticRedirectFromConfig(req('http://x/other'), redirects)
    ).resolves.toBe(false);
  });

  it('is false when there are no redirects configured', async () => {
    await expect(
      isStaticRedirectFromConfig(req('http://x/old'), [])
    ).resolves.toBe(false);
  });
});

describe('generateRandomPort', () => {
  it('returns a port within the documented [1024, 11023] range', () => {
    for (let i = 0; i < 50; i++) {
      const port = generateRandomPort();
      expect(port).toBeGreaterThanOrEqual(1024);
      expect(port).toBeLessThan(11024);
    }
  });
});
