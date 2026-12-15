/**
 * Podiums de la cote hebdomadaire, mis en forme pour les pages /cotes/.
 *
 * Source : data/cotes/podiums-hebdo.json, archivé chaque semaine par
 * `cote-hebdo.yml` après publication sur Discord et les réseaux. On ne
 * recalcule RIEN ici : la page montre exactement le podium déjà publié,
 * avec ses garde-fous (fraîcheur, plancher de prix, confirmation avg7)
 * appliqués par scripts/cote-hebdo.mjs.
 *
 * POURQUOI des pages. La cote n'existait qu'en image (Discord, X,
 * Instagram) : ni Google ni les moteurs IA ne lisent un chiffre dans une
 * vignette. C'est pourtant la seule donnée que nous sommes seuls à
 * publier, donc la plus citable.
 */
import podiums from '../../data/cotes/podiums-hebdo.json';

export const MARCHES = {
  jp: { slug: 'japon', libelle: 'cartes japonaises' },
  int: { slug: 'international', libelle: 'cartes internationales' },
};

const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export const euros = (n) => eur.format(n);

export const dateLongue = (iso) =>
  new Date(`${iso}T12:00:00Z`)
    .toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Europe/Paris',
    })
    .replace(/^1 /, '1er ');

/* « Mewtwo — ミュウツーGX » (forme Discord) devient « Mewtwo (ミュウツーGX) » :
   la page ne porte pas de tiret cadratin. */
const nomLisible = (affichage) => affichage.replace(/\s+[\u2013\u2014]\s+(.+)$/, ' ($1)');

/** Toutes les semaines publiées, la plus récente d'abord. */
export function semainesPokemon() {
  return podiums
    .map((s) => ({
      ...s,
      podium: s.podium.filter((c) => c.ok).map((c) => ({ ...c, affichage: nomLisible(c.affichage) })),
      slug: `${s.date}-${MARCHES[s.marche]?.slug ?? s.marche}`,
      marcheLibelle: MARCHES[s.marche]?.libelle ?? s.marche,
    }))
    .filter((s) => s.podium.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Phrase d'ouverture citable telle quelle par un moteur de réponse. */
export function phraseResume(s) {
  const [premiere] = s.podium;
  const type = s.marche === 'jp' ? 'japonaise' : 'internationale';
  return (
    `Au ${dateLongue(s.date)}, la carte Pokémon ${type} dont la cote a le plus monté sur Cardmarket ` +
    `est ${premiere.affichage}${premiere.set ? ` (${premiere.set})` : ''}, à ${euros(premiere.actuel)}, ` +
    `soit +${premiere.variation} % par rapport à sa moyenne des 30 derniers jours.`
  );
}
