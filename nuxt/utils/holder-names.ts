/**
 * What each investor's id stands for.
 *
 * The id is what an address carries and the name is what a title reads, so
 * both are needed wherever a page is described. Only these two fields are
 * here: the holdings artifact is sixteen kilobytes, and the pages that would
 * carry it are already over their weight budget.
 *
 * holder-names.spec.ts holds this to the artifact, so a name that changes
 * there cannot quietly stay wrong here.
 */
export const HOLDER_NAMES: Record<string, string> = {
  "alain-weill": "Alain Weill",
  "ard-zdf": "ARD / ZDF",
  "arte-deutschland-tv-gmbh": "Arte Deutschland TV GmbH",
  "arte-france": "Arte France",
  "artemis": "Artémis",
  "association-gunter-holzmann": "Association Günter-Holzmann",
  "bayard": "Bayard",
  "bernard-arnault": "Bernard Arnault",
  "cma-cgm": "CMA CGM",
  "combat-solutions": "Combat Solutions",
  "credit-mutuel": "Crédit Mutuel",
  "daniel-kretinsky": "Daniel Křetínský",
  "famille-dassault": "Famille Dassault",
  "famille-hurbain": "Famille Hurbain",
  "fonds-pour-l-independance-de-la-presse": "Fonds pour l’indépendance de la presse",
  "france-medias-monde": "France Médias Monde",
  "france-television": "France Télévision",
  "francois-pinault": "François Pinault",
  "groupe-dassault": "Groupe Dassault",
  "groupe-ebra": "Groupe EBRA",
  "groupe-le-monde": "Groupe Le Monde",
  "groupe-les-echos-le-parisien": "Groupe Les Échos - Le Parisien",
  "groupe-sebdo-le-point": "Groupe Sebdo-Le Point",
  "groupe-sud-ouest-france": "Groupe Sud Ouest France",
  "humanoid": "Humanoïd",
  "la-voix-du-nord-sa": "La Voix du Nord SA",
  "lander-de-republique-federale-d-allemagne": "Länder de République fédérale d’Allemagne",
  "le-monde-libre": "Le Monde libre",
  "les-amis-du-monde-diplomatique": "Les Amis du Monde diplomatique",
  "les-augustins-de-l-assomption": "Les Augustins de l’Assomption",
  "lvmh": "LVMH",
  "matthieu-pigasse": "Matthieu Pigasse",
  "presse-independante-sas": "Presse indépendante SAS",
  "radio-france": "Radio France",
  "republique-francaise": "République française",
  "rodolphe-saade": "Rodolphe Saadé",
  "rossel-france": "Rossel France",
  "xavier-niel": "Xavier Niel"
};

/**
 * Holders a past edition of the map recorded and the present one does not:
 * their addresses were published, so they lead to who stands in their place,
 * or to the map where nobody does.
 */
export const FORMER_HOLDERS: Record<string, string | undefined> = {
  'altice': undefined,
  'berlys-media': undefined,
  'credit-agricole': undefined,
  'famille-lemoine': undefined,
  'fonds-de-dotation-pour-une-presse-independante': undefined,
  'groupe-rossel': 'rossel-france',
  'groupe-rossel-la-voix': 'rossel-france',
  'madison-cox': undefined,
  'njj': undefined,
  'patrick-drahi': undefined,
  'republique-federale-d-allemagne': 'lander-de-republique-federale-d-allemagne',
};

/** Whether an id is one of the holders recorded. */
export const isHolder = (id: string): boolean => Object.hasOwn(HOLDER_NAMES, id);

/** The name an id stands for, or the id when it stands for nobody recorded. */
export const holderNameOf = (id: string): string => (isHolder(id) ? HOLDER_NAMES[id]! : id);
