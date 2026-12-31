import { describe, expect, it } from 'vitest';
import { ARRANGEMENTS, homesOf } from '../../src/utils/topic-map-arrangements';
import { t } from '../../src/utils/i18n';

const field = { width: 160, height: 90 };

const dots = [
  { id: 0, cx: 10, cy: 10, r: 6, articles: 500, family: 0 },
  { id: 1, cx: 20, cy: 15, r: 5, articles: 300, family: 0 },
  { id: 2, cx: 120, cy: 70, r: 4, articles: 200, family: 1 },
  { id: 3, cx: 130, cy: 80, r: 3, articles: 100, family: 1 },
  { id: 4, cx: 80, cy: 45, r: 2, articles: 50, family: 2 },
];

const apart = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

describe('the arrangements a reader can ask the map for', () => {
  it('offers the reading, the families and the weight, and nothing it cannot draw', () => {
    expect(ARRANGEMENTS).toEqual(['reading', 'families', 'volume']);
  });

  it('leaves the reading where the projection put it', () => {
    const homes = homesOf(dots, field, 'reading');
    expect(homes.get(0)).toEqual({ x: 10, y: 10 });
    expect(homes.get(3)).toEqual({ x: 130, y: 80 });
  });

  it('gathers a family together, and holds the families apart', () => {
    const homes = homesOf(dots, field, 'families');
    const within = apart(homes.get(0)!, homes.get(1)!);
    const between = apart(homes.get(0)!, homes.get(2)!);
    expect(within).toBeLessThan(between);
  });

  it('reads the weight from the middle out: the heaviest subject at the heart', () => {
    const homes = homesOf(dots, field, 'volume');
    const middle = { x: field.width / 2, y: field.height / 2 };
    const away = dots.map((dot) => apart(homes.get(dot.id)!, middle));
    expect(away[0]!).toBeLessThan(away[2]!);
    expect(away[2]!).toBeLessThan(away[4]!);
  });

  it('keeps every subject inside the field, whatever is asked of it', () => {
    for (const how of ARRANGEMENTS) {
      for (const dot of dots) {
        const at = homesOf(dots, field, how).get(dot.id)!;
        expect(at.x, `${how} pushed ${dot.id} off the left`).toBeGreaterThanOrEqual(dot.r);
        expect(at.x, `${how} pushed ${dot.id} off the right`).toBeLessThanOrEqual(
          field.width - dot.r,
        );
        expect(at.y, `${how} pushed ${dot.id} off the top`).toBeGreaterThanOrEqual(dot.r);
        expect(at.y, `${how} pushed ${dot.id} off the bottom`).toBeLessThanOrEqual(
          field.height - dot.r,
        );
      }
    }
  });

  it('places a subject with no family of its own, rather than dropping it', () => {
    const loose = [...dots, { id: 5, cx: 5, cy: 5, r: 2, articles: 10 }];
    expect(homesOf(loose, field, 'families').get(5)).toBeDefined();
  });
});

describe('the words under "par volume" say what the drawing does', () => {
  it('spirals the loudest keyword to the middle, and says so in both tongues', () => {
    const homes = homesOf(dots, field, 'volume');
    const middle = { x: field.width / 2, y: field.height / 2 };
    const loudest = apart(homes.get(0)!, middle);
    const quietest = apart(homes.get(4)!, middle);
    expect(loudest, 'the loudest sits nearer the middle than the quietest').toBeLessThan(quietest);

    // The note promised a left-to-right ranking the drawing never made.
    for (const locale of ['fr-FR', 'en-GB'] as const) {
      const hint = t('topic-map.arrangement.volume.hint', undefined, locale);
      expect(hint).not.toMatch(/gauche à droite|left to right/i);
      expect(hint).toMatch(/centre|middle/i);
    }
  });
});
