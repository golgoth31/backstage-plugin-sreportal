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

function declarationsFor(selector: string): string {
  const blocks = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)];
  return blocks
    .filter(([, selectors]) =>
      selectors.split(',').some(part => part.trim() === selector),
    )
    .map(([, , body]) => body)
    .join('\n');
}

test('squares visible Backstage search fields, section tabs, select triggers, and buttons', () => {
  for (const selector of [
    '.sreportal-page .bui-SearchFieldInputWrapper',
    '.sreportal-page .bui-ButtonLink',
    '.sreportal-page .bui-SelectTrigger',
    '.sreportal-page .bui-Button',
  ]) {
    expect(declarationsFor(selector)).toMatch(/border-radius:\s*0\s*(;|$)/);
  }
});

test('the stylesheet is imported and kept by a bundler', () => {
  const routes = readFileSync(
    join(__dirname, 'components/SreportalRoutes.tsx'),
    'utf8',
  );
  expect(routes).toContain("import '../styles.css';");

  const { sideEffects } = JSON.parse(
    readFileSync(join(__dirname, '../package.json'), 'utf8'),
  );
  // The package build turns styles.css into dist/styles.css.esm.js.
  expect(sideEffects).toEqual(
    expect.arrayContaining(['**/*.css', '**/*.css.esm.js']),
  );
});
