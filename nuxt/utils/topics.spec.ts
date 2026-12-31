import { describe, expect, it } from 'vitest';
import { TOPIC_LABELS, classifyPost, normalizeTopicText } from './topics';

describe('normalizeTopicText', () => {
  it('folds the accents the snapshots are inconsistent about', () => {
    expect(normalizeTopicText('Élysée')).toBe('elysee');
    expect(normalizeTopicText('CONDAMNÉ')).toBe('condamne');
  });
});

describe('classifyPost', () => {
  it('does not match a keyword inside a longer word', () => {
    expect(classifyPost('la politique du jour', { Europe: { keywords: ['ue'] } })).toEqual([]);
    expect(classifyPost('il est presque parti', { Europe: { keywords: ['ue'] } })).toEqual([]);
    expect(classifyPost('un article de départ', { Art: { keywords: ['art'] } })).toEqual([]);
  });

  it('matches a keyword standing as its own word', () => {
    expect(classifyPost("l'UE a décidé", { Europe: { keywords: ['ue'] } })).toEqual(['Europe']);
  });

  it('matches across accents, which the snapshots are inconsistent about', () => {
    expect(classifyPost('la Commission europeenne', { E: { keywords: ['européenne'] } })).toEqual([
      'E',
    ]);
  });

  it('matches a multi-word keyword', () => {
    expect(classifyPost('une mise en examen', { J: { keywords: ['mise en examen'] } })).toEqual([
      'J',
    ]);
  });

  it('returns every matching topic, not the first', () => {
    const config = { A: { keywords: ['gaza'] }, B: { keywords: ['proces'] } };
    expect(classifyPost('procès sur Gaza', config).sort()).toEqual(['A', 'B']);
  });

  it('returns nothing for text with no keyword in it', () => {
    expect(classifyPost('rien de particulier', { A: { keywords: ['gaza'] } })).toEqual([]);
  });

  it('returns nothing for empty text', () => {
    expect(classifyPost('', { A: { keywords: ['gaza'] } })).toEqual([]);
  });
});

describe('TOPIC_LABELS', () => {
  it('carries 22 topics and no Autres', () => {
    expect(TOPIC_LABELS).toHaveLength(22);
    expect(TOPIC_LABELS).not.toContain('Autres');
  });

  it('classifies real French copy against the shipped config', () => {
    // The shipped config must actually fire: a config whose keywords never
    // match is indistinguishable from no classifier at all.
    expect(classifyPost('Le procès en appel du dirigeant').length).toBeGreaterThan(0);
  });
});

describe('classifyPost — keywords that were catching the wrong articles', () => {
  // Each of these was observed on the live page, classified into a topic the
  // article has nothing to do with.
  it('does not read any French president as Donald Trump', () => {
    const text =
      "Pascal Praud et Nicolas Sarkozy ont dîné ensemble, à la veille de la condamnation de l'ex-président à 5 ans de prison.";
    expect(classifyPost(text)).not.toContain('Donald Trump / Administration Trump / Trump');
  });

  it('still reads an article that is about Trump as about Trump', () => {
    expect(classifyPost('Donald Trump à la Maison Blanche')).toContain(
      'Donald Trump / Administration Trump / Trump',
    );
  });

  it('does not read a television channel as a social network', () => {
    const text = "Les équipes de la chaîne CNews ont été expulsées de la mobilisation.";
    expect(classifyPost(text)).not.toContain('Réseau social / Cyberattaque / Réseaux sociaux');
  });

  it('still reads an article about a social network as one', () => {
    expect(classifyPost('Une panne de Facebook et Instagram')).toContain(
      'Réseau social / Cyberattaque / Réseaux sociaux',
    );
  });

  it('does not read a fire brigade topic into an article about the police', () => {
    expect(classifyPost('La police a interpellé trois personnes.')).not.toContain(
      'Pompiers / Incendie / Feu',
    );
  });

  it('does not read "lors de" as politics', () => {
    expect(classifyPost('Un but marqué lors de la seconde mi-temps.')).not.toContain(
      'Politique / Débat / Actualité',
    );
  });

  it('does not read a year as the climate', () => {
    expect(classifyPost('Le chiffre d’affaires 2024 du groupe.')).not.toContain(
      'Réchauffement climatique / Climatique / Climat',
    );
  });

  it('does not read anyone named François as the Catholic church', () => {
    expect(classifyPost('François Ruffin était à Amiens.')).not.toContain(
      'Catholique / Église / Saint',
    );
  });

  it('does not read a place name as the Catholic church', () => {
    expect(classifyPost('Une manifestation à Saint-Denis.')).not.toContain(
      'Catholique / Église / Saint',
    );
  });

  it('does not read a theatre word as the art topic', () => {
    expect(classifyPost('La salle était pleine à craquer.')).not.toContain(
      'Dessin / Art / Portrait',
    );
  });
});
