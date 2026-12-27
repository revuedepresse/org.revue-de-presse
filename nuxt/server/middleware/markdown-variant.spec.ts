import { describe, expect, it } from 'vitest';
import { variantForMarkdownPath } from './markdown-variant';
import { canonicalForMarkdown, localizeDate } from '../../utils/addresses';

const DAY = '2025-07-06';
const SUFFIX = localizeDate(DAY);
const DATED = `/${DAY}/actualites-du-${SUFFIX}`;

describe('variantForMarkdownPath', () => {
  it('takes the list and ranking from the path, not from a query', () => {
    expect(variantForMarkdownPath(`${DATED}/medias-societaires-coop-medias.md`)).toEqual({
      day: DAY,
      list: 'medias-societaires-coop-medias',
      ranking: undefined,
    });
    expect(
      variantForMarkdownPath(`${DATED}/presse-francaise-et-medias-societaires-coop-medias/premiere-mesure.md`),
    ).toEqual({ day: DAY, list: 'presse-francaise-et-medias-societaires-coop-medias', ranking: 'premiere-mesure' });
  });

  it('reads the default reading from the bare address', () => {
    expect(variantForMarkdownPath(`${DATED}.md`)).toEqual({
      day: DAY,
      list: 'presse-francaise',
      ranking: undefined,
    });
  });

  it('declines an address that is not a Markdown day', () => {
    expect(variantForMarkdownPath(DATED)).toBeUndefined();
    expect(variantForMarkdownPath('/llms.txt')).toBeUndefined();
    expect(variantForMarkdownPath(`${DATED}/pas-une-liste.md`)).toBeUndefined();
  });

  it('names the HTML page of the same reading as canonical, under its prefix', () => {
    const variant = variantForMarkdownPath(`${DATED}/medias-societaires-coop-medias.md`);
    expect(canonicalForMarkdown(variant!)).toBe(
      `https://revue-de-presse.org/fr-FR${DATED}/medias-societaires-coop-medias`,
    );
    expect(canonicalForMarkdown(variant!)).not.toContain('.md');
  });
});
