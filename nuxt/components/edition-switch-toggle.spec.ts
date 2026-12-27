import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const shell = readFileSync(join(__dirname, 'AppShell.vue'), 'utf8');
const config = readFileSync(join(__dirname, '../nuxt.config.ts'), 'utf8');

// Changing edition used to fetch the whole document again, so the reader
// waited through a cold render for a page the app could draw itself. The
// switch keeps its href — a middle click and a reader without scripting need
// it — and the shell routes the plain left click instead.
describe('changing edition does not reload the document', () => {
  const component = readFileSync(
    join(__dirname, '../../design-system/src/components/EditionSwitch.vue'),
    'utf8',
  );

  it('keeps the href that a copied link and a scriptless reader follow', () => {
    expect(component).toMatch(/:href="href"/);
  });

  it('hands a plain left click to the app instead of the browser', () => {
    expect(component).toMatch(/@click="navigate"/);
    expect(component).toMatch(/event\.preventDefault\(\)/);
  });

  it('leaves every click that means "open this elsewhere" to the browser', () => {
    expect(component).toMatch(/event\.button !== 0/);
    expect(component).toMatch(/metaKey \|\| event\.ctrlKey \|\| event\.shiftKey \|\| event\.altKey/);
  });

  it('is routed by the shell rather than followed', () => {
    expect(shell).toMatch(/router\.push\(href\)/);
    expect(shell).toMatch(/:on-edition-switch="goToOtherEdition"/);
  });
});

// usEditionEnabled() reads process.env, which the browser does not have. The
// server therefore rendered the edition switch and the list picker and
// hydration removed them: the control flickered in and vanished, on every
// page, with nothing in the console to say why. Whatever the browser has to
// agree with the server about travels through the runtime config.
describe('the US edition flag reaches the browser', () => {
  it('is published in the public runtime config', () => {
    expect(config).toMatch(/usEditionEnabled:\s*process\.env\.NUXT_PUBLIC_US_EDITION_ENABLED/);
  });

  it('is read from the runtime config in the shell, never from process.env', () => {
    expect(shell).toMatch(/useRuntimeConfig\(\)\.public\.usEditionEnabled/);
    expect(shell).not.toMatch(/usEditionEnabled\(\)/);
  });

  it('gates the switch and the list picker on that same value', () => {
    expect(shell).toMatch(/usEditionIsPublished\.value \? \(editionLocale/);
    expect(shell).toMatch(/listsForLocale\(editionLocale\.value, usEditionIsPublished\.value\)/);
  });
});
