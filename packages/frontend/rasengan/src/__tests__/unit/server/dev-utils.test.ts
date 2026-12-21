import { describe, it, expect } from 'vitest';
import {
  isDataRequest,
  isStaticRedirectFromConfig,
  stripDataSuffix,
  generateRandomPort,
} from '../../../server/dev/utils.js';

function req(url: string, headers: Record<string, string> = {}) {
  return new Request(url, { headers });
}

describe('isDataRequest', () => {
  it('is true when Accept includes application/json', () => {
    expect(
      isDataRequest(req('http://x/pricing', { accept: 'application/json' }))
    ).toBe(true);
  });

  it('is true when the pathname ends in .data, regardless of Accept', () => {
    expect(isDataRequest(req('http://x/pricing.data'))).toBe(true);
  });

  it('is false for a plain document request', () => {
    expect(
      isDataRequest(req('http://x/pricing', { accept: 'text/html' }))
    ).toBe(false);
  });
});

describe('stripDataSuffix', () => {
  it('removes a trailing .data suffix', () => {
    expect(stripDataSuffix('/pricing.data')).toBe('/pricing');
  });

  it('removes .data only from the end, not from within the path', () => {
    expect(stripDataSuffix('/data.center/pricing.data')).toBe(
      '/data.center/pricing'
    );
  });

  it('leaves a pathname without the suffix unchanged', () => {
    expect(stripDataSuffix('/pricing')).toBe('/pricing');
  });

  it('leaves the root path unchanged', () => {
    expect(stripDataSuffix('/')).toBe('/');
  });
});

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
