import { createApp, eventHandler, toWebHandler } from 'h3';
import { beforeEach, describe, expect, it } from 'vitest';
import { serverGlobals } from '../../test/nitro';
import door from './studio-door';

const KEY = 'k3y_of-the-studio';
let studioPath: string;
const ask = toWebHandler(createApp().use(door).use(eventHandler(() => 'page')));
const statusOf = async (path: string): Promise<number> => (await ask(new Request(`https://site.example${path}`))).status;

beforeEach(() => {
  studioPath = KEY;
  serverGlobals.useRuntimeConfig = () => ({ studioPath });
});

describe('the door of the studio', () => {
  it.each([`/studio/${KEY}`, `/studio/${KEY}?problem=busy`, '/', '/fr-FR/studio', '/api/studio/account', '/studio-client-metadata.json'])('lets %s through', async (path) => {
    expect(await statusOf(path)).toBe(200);
  });

  it.each(['/studio', '/studio/', '/studio/tiktok', `/studio/${KEY}x`, `/studio/${KEY}/more`, `/studio/${KEY.toUpperCase()}`, '/Studio/tiktok', '/%73tudio/tiktok', '//studio/tiktok', '/studio/tiktok%E0'])(
    'knows no page at %s', async (path) => {
      expect(await statusOf(path)).toBe(404);
    });

  it.each(['', 'a/b', 'x.y', 'a b'])('stays shut when the setting is %j', async (value) => {
    studioPath = value;
    expect(await statusOf(`/studio/${value}`)).toBe(404);
    expect(await statusOf('/studio/tiktok')).toBe(404);
  });
});
