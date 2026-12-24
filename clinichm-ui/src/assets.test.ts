import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const projectRoot = process.cwd();

describe('favicon assets', () => {
  it('serves the logo as WebP under 100 kB and references it from index.html', () => {
    const webpPath = resolve(projectRoot, 'public/logo-chm.webp');
    expect(existsSync(webpPath)).toBe(true);
    const bytes = readFileSync(webpPath);
    expect(bytes.length).toBeLessThan(100_000);
    expect(bytes.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(bytes.subarray(8, 12).toString('ascii')).toBe('WEBP');

    const html = readFileSync(resolve(projectRoot, 'index.html'), 'utf8');
    expect(html).toContain('<link rel="icon" type="image/webp" href="/logo-chm.webp" />');

    expect(existsSync(resolve(projectRoot, 'src/assets/logo-chm.png'))).toBe(false);
  });
});
