import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';

/** The rules a filled box and a clear button need in a brand's stylesheet (0207). */
const sheet = brandStylesheet(loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition')));

test('each full data fill hands its colour and words to what is in it', () => {
  expect(sheet).toContain('.ir\\:ir-filled.ir-fill-data-1{--ir-area-fill:var(--data-1);--ir-area-words:var(--data-1-text)}');
});

test('a clear button in a filled area takes the area words', () => {
  expect(sheet).toContain('.ir-wash-clear:not([aria-disabled="true"]){color:var(--ir-area-words)!important;background-color:transparent!important}');
});
