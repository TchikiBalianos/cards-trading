/**
 * Appel à la liste d'attente adapté au type d'article.
 *
 * POURQUOI. Le blog finissait chaque article par le même encart, qu'on lise
 * un guide pour débutant, une flambée de cote ou la fiche d'une extension.
 * Un lecteur venu pour une cote ne pense pas « bêta », il pense « combien
 * vaut ma carte » : l'encart doit partir de sa question.
 *
 * Partagé par la page d'article (`src/pages/blog/[...slug].astro`), les
 * pages de cote (`src/pages/cotes/`) et les tests (`appel-waitlist.test.mjs`).
 *
 * ⚠️ Aucun chiffre ni promesse hors de ce qui est déjà affiché sur la
 * landing et dans `llms.txt` : scan, paiement bloqué jusqu'à réception,
 * 0 % de commission pendant la bêta. Toute nouvelle promesse se valide
 * d'abord sur la landing.
 */

export const TYPES_APPEL = ['debutant', 'valeur', 'joueur', 'sortie', 'general'];

const norm = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/* Règles évaluées dans l'ordre : la première qui correspond l'emporte.
   Un article de marché qui parle aussi de méta reste un article de valeur :
   c'est la question d'argent qui convertit le mieux vers une marketplace. */
const REGLES = [
  {
    type: 'debutant',
    categories: ['guide'],
    tags: ['guide', 'debutant', 'lexique', 'conservation', 'contrefacon'],
    slug: /guide|debuter|debutant/,
  },
  {
    type: 'valeur',
    categories: [],
    tags: ['marche', 'investissement', 'grading', 'achat', 'cote', 'prix', 'scalping'],
    slug: /cote|prix|flambe|effondr|record|valeur/,
  },
  {
    type: 'joueur',
    categories: ['strategie'],
    tags: ['meta', 'competitif', 'rotation', 'standard', 'deck-building', 'tournoi'],
    slug: /meta|bannissement|suspendu|leaders?\b/,
  },
  {
    type: 'sortie',
    categories: ['actualite'],
    tags: ['actualite', 'sortie', 'avant-premiere', 'precommande', 'nouveaute', 'calendrier', 'produits', 'extension', 'booster'],
    slug: /sortie|date|calendrier|devoile|annonce|avant-premiere|lancement|set-?\d+/,
  },
];

/**
 * @param {{ slug: string, category: string, tags?: string[], appel?: string }} article
 * @returns {string} un des TYPES_APPEL
 */
export function typeAppel({ slug, category, tags = [], appel }) {
  if (appel && TYPES_APPEL.includes(appel)) return appel;
  const t = tags.map(norm);
  const s = norm(slug);
  /* Deux passes : la catégorie et les tags, choisis par le rédacteur,
     priment sur le slug, qui n'est qu'un indice (« guide-produits » est
     un guide d'achat de sorties, pas un guide pour débutant). */
  for (const r of REGLES) {
    if (r.categories.includes(category) || t.some((x) => r.tags.includes(x))) return r.type;
  }
  for (const r of REGLES) {
    if (r.slug.test(s)) return r.type;
  }
  return 'general';
}

/**
 * Texte de l'encart. `jeu` est le libellé court du TCG (« One Piece »),
 * ou vide pour une rubrique transverse.
 */
export function texteAppel(type, jeu = '') {
  const deJeu = jeu ? ` ${jeu}` : '';
  switch (type) {
    case 'debutant':
      return {
        titre: 'Vos premières cartes, sans mauvaise surprise',
        texte:
          "Sur Cards-Trading, le paiement reste bloqué jusqu'à ce que vous ayez reçu la carte. " +
          'De quoi acheter sereinement, même sans connaître le vendeur. 0 % de commission pendant toute la bêta.',
        bouton: "Rejoindre la liste d'attente",
        lien: null,
      };
    case 'valeur':
      return {
        titre: `Une carte${deJeu} qui a pris de la valeur ? Vendez-la en un scan`,
        texte:
          'Scannez votre carte, elle est en vente. Le paiement de l’acheteur reste bloqué ' +
          'jusqu’à réception, et la commission est à 0 % pendant toute la bêta.',
        bouton: "Rejoindre la liste d'attente",
        /* Seule la cote Pokémon a ses pages : ne pas l'offrir à un lecteur One Piece. */
        lien: !jeu || jeu === 'Pokémon' ? { href: '/cotes/', texte: 'Voir le top des hausses Pokémon de la semaine' } : null,
      };
    case 'joueur':
      return {
        titre: `Il vous manque une carte${deJeu} pour votre deck ?`,
        texte:
          'Achetez et vendez vos cartes à l’unité entre joueurs, paiement bloqué jusqu’à réception. ' +
          'Vos cartes qui ne servent plus se mettent en vente en un scan. 0 % de commission pendant la bêta.',
        bouton: "Rejoindre la liste d'attente",
        lien: null,
      };
    case 'sortie':
      return {
        titre: `Revendez vos doubles${deJeu} dès l’ouverture`,
        texte:
          'Le jour de la sortie, scannez vos cartes en double : elles sont en vente. ' +
          'Le paiement reste bloqué jusqu’à réception, 0 % de commission pendant toute la bêta.',
        bouton: "Rejoindre la liste d'attente",
        lien: null,
      };
    default:
      return {
        titre: 'La bêta Cards-Trading ouvre bientôt',
        texte:
          "Scannez votre carte, elle est en vente. Le paiement reste bloqué jusqu'à réception. " +
          '0 % de commission pendant toute la bêta.',
        bouton: "Rejoindre la liste d'attente",
        lien: null,
      };
  }
}
