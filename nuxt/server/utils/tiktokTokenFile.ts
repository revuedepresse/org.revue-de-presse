import { constants } from 'node:fs';
import { access, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { rewriteEnvLine } from '../../../social/tiktok/src/tiktok/rewriteEnvLine';

const NAME = 'TIKTOK_REFRESH_TOKEN';

/**
 * The refresh token held in the file the daily publisher reads, provided the
 * next one can be saved there: an exchange spends the token it is made with.
 */
export const refreshTokenIn = async (path: string): Promise<string | undefined> => {
  try {
    await access(dirname(path), constants.W_OK);
    const said = new RegExp(`^${NAME}=(.*)$`, 'm').exec(await readFile(path, 'utf8'))?.[1];
    const token = said?.trim().replace(/^(['"])(.*)\1$/, '$2');

    return token === '' ? undefined : token;
  } catch {
    return undefined;
  }
};

export const saveRefreshToken = async (path: string, token: string): Promise<void> => {
  if (!/^[\w.!~*%+/=-]+$/.test(token)) throw new Error('the token is not one line of plain characters');

  await rewriteEnvLine(path, NAME, token);
};
