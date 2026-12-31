import { describe, expect, it } from 'vitest';
import { entitiesOf, entityIndex } from './entities';

describe('entitiesOf', () => {
  it('finds a person named in the middle of a sentence', () => {
    expect(entitiesOf('Le ministre Gérald Darmanin a répondu.')).toContain('Gérald Darmanin');
  });

  it('joins a name through its particles', () => {
    expect(entitiesOf('Une tribune de Marine Le Pen hier.')).toContain('Marine Le Pen');
    expect(entitiesOf('Saisine de la Cour des comptes.')).toContain('Cour des comptes');
  });

  it('keeps an acronym, which is how an outlet is often named', () => {
    expect(entitiesOf('Une plainte contre CNews et le RN.')).toEqual(
      expect.arrayContaining(['CNews', 'RN']),
    );
  });

  it('keeps a hyphenated place name whole', () => {
    expect(entitiesOf('Rassemblement à Saint-Denis ce soir.')).toContain('Saint-Denis');
  });

  it('does not take a word for a name just because a sentence starts with it', () => {
    expect(entitiesOf('Trois personnes ont été interpellées.')).not.toContain('Trois');
  });

  it('does take a name that opens a sentence', () => {
    expect(entitiesOf('Emmanuel Macron reçoit les syndicats.')).toContain('Emmanuel Macron');
  });

  it('leaves the lowercase words of a sentence alone', () => {
    expect(entitiesOf('le gouvernement a tranché hier soir')).toEqual([]);
  });

  it('names each entity once however often it appears', () => {
    expect(entitiesOf('Macron et Macron encore, dit Macron.')).toEqual(['Macron']);
  });

  it('strips the wire marker an outlet opened its post with', () => {
    expect(entitiesOf('ALERTE INFO Gaza : un cessez-le-feu annoncé.')).toEqual(['Gaza']);
    expect(entitiesOf('URGENT Emmanuel Macron convoque le conseil.')).toEqual([
      'Emmanuel Macron',
    ]);
  });

  it('drops a post that is nothing but markers', () => {
    expect(entitiesOf('ALERTE INFO URGENT')).toEqual([]);
  });

  it('keeps a marker word that is part of the name itself', () => {
    expect(entitiesOf('Une plainte visant France Info a été déposée.')).toContain(
      'France Info',
    );
  });

  it('keeps the determiner that belongs to a title', () => {
    // Stripping it here would hide "Les Jours" from the outlet filter, which
    // matches on the name the outlet publishes under.
    expect(entitiesOf('Une enquête des Jours. Les Jours ont publié.')).toContain('Les Jours');
  });

  it('is not fooled by a contraction that opens a sentence', () => {
    expect(entitiesOf('C’est le gouvernement qui décide.')).toEqual([]);
  });

  it('does not read a bare preposition as a name', () => {
    expect(entitiesOf('En Bretagne, la mobilisation continue.')).toEqual(['Bretagne']);
  });

  it('skips a month, a weekday and a direction, which are not entities', () => {
    const found = entitiesOf('Jeudi 5 Novembre, le Nord a voté.');
    expect(found).not.toContain('Jeudi');
    expect(found).not.toContain('Novembre');
  });
});

describe('entityIndex', () => {
  const texts = [
    'Emmanuel Macron et Gérald Darmanin se sont vus.',
    'Emmanuel Macron a reçu Gérald Darmanin.',
    'Emmanuel Macron parle du budget.',
    'Une seule mention de Jordan Bardella.',
  ];

  it('keeps an entity seen in enough articles', () => {
    const index = entityIndex(texts, { floor: 2 });
    expect(index.map((e) => e.name)).toContain('Emmanuel Macron');
  });

  it('drops an entity seen once, which is noise at this scale', () => {
    const index = entityIndex(texts, { floor: 2 });
    expect(index.map((e) => e.name)).not.toContain('Jordan Bardella');
  });

  it('counts the articles an entity appears in, not its mentions', () => {
    const macron = entityIndex(texts, { floor: 2 }).find((e) => e.name === 'Emmanuel Macron');
    expect(macron?.articles).toBe(3);
  });

  it('orders the entities by how widely they are carried', () => {
    const index = entityIndex(texts, { floor: 2 });
    expect(index[0]?.name).toBe('Emmanuel Macron');
  });

  it('records which articles each entity appeared in, for the graph', () => {
    const darmanin = entityIndex(texts, { floor: 2 }).find(
      (e) => e.name === 'Gérald Darmanin',
    );
    expect(darmanin?.seen).toEqual([0, 1]);
  });
});
