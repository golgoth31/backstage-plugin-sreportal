import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(__dirname, 'styles.css'), 'utf8');

test('centers the plugin column at 1280px with SRE Portal padding', () => {
  expect(css).toMatch(/\.sreportal-page\s*\{[^}]*max-width:\s*1280px/);
  expect(css).toMatch(/\.sreportal-page\s*\{[^}]*margin-inline:\s*auto/);
  expect(css).toMatch(/\.sreportal-page\s*\{[^}]*padding:\s*24px 16px/);
  expect(css).toMatch(/\.sreportal-page\s*\{[^}]*width:\s*100%/);
  expect(css).toMatch(/\.sreportal-page\s*\{[^}]*box-sizing:\s*border-box/);
});
