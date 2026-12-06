/*
  Fond d'ambiance généré par IA pour les vignettes des NOUVEAUX articles de blog
  (Cloudflare Workers AI, FLUX.2 [klein] 9B). Décision de Julian du 30 novembre 2026 :
  les vignettes d'articles seulement, jamais les visuels des posts éditoriaux.

  Le fond est un CONFORT, jamais une dépendance : secret absent, quota, HTTP 500,
  filtre de contenu, délai dépassé, octets illisibles, tout rend `null` avec un
  avertissement, et la vignette garde son motif SVG. La publication n'est jamais
  bloquée.

  Coût borné : une image par article (les deux formats sont deux recadrages de la même
  image), aucune relance, au plus MAX_IMAGES_PAR_PASSAGE par passage, et plus aucun
  appel après un 401, 403 ou 429.

  Les invites suivent les règles de l'essai (`verifierScenes`) : aucune carte réelle,
  aucun personnage, aucune licence nommée, aucun texte. Elles ne reprennent RIEN de
  l'article, dont le titre nomme justement licences et personnages.
*/

import { FOND } from './charte.mjs';
import { FOURNISSEURS, genererImage, secretsManquants } from './image-ia.mjs';
import { styleAvecAccent, verifierScenes } from './essai-images.mjs';
import { hachage } from './motifs.mjs';

/* Une image coûte environ 1 364 neurones sur 10 000 gratuits par jour, soit 7 images.
   Quatre par passage laissent de la marge à une relance, mais pas à un aperçu de quatre
   articles (essai-images-ia.yml) lancé avant la publication du jour : celle-ci recevrait
   un 429 et prendrait le motif. */
export const MAX_IMAGES_PAR_PASSAGE = 4;
export const DELAI_MS = 60_000;

/* Aucune présence humaine : la scène avec des mains a reçu deux fois HTTP 500 le
   8 novembre 2026. Pas de dés à faces numérotées non plus, le modèle y écrirait. */
export const SCENES_FOND = [
  { id: 'table-de-jeu', prompt: 'A dark wooden gaming table at night seen from a low angle, tidy stacks of trading cards lying face down with plain navy blue backs, a few cards fanned out, clear card sleeves, and a desk lamp casting a pool of light.' },
  { id: 'classeur', prompt: 'Macro photograph of a collector\'s binder lying open on a dark desk, clear plastic pockets each holding a trading card shown from its plain navy blue back, soft window light, card sleeves blurred in the background.' },
  { id: 'echange', prompt: 'Close-up photograph of two small stacks of trading cards, shown from their plain navy blue backs, sliding toward each other across a wooden table, a softly blurred shop with small round lights behind.' },
  { id: 'vitrine', prompt: 'A glass display case in a dim collector shop at night, a few trading cards standing in clear acrylic holders and turned to show their plain navy blue backs, small spotlights and gentle reflections on the glass.' },
  { id: 'jetons', prompt: 'Macro photograph of smooth translucent glass counter beads and small crystal tokens on a dark felt playmat, a face-down deck of trading cards with plain navy blue backs softly blurred behind.' },
  { id: 'protections', prompt: 'A neat row of clear rigid card holders standing on a dark shelf, each protecting a trading card shown from its plain navy blue back, backlit edges catching the light, soft bokeh behind.' },
  { id: 'rangement', prompt: 'An open wooden storage box filled with tightly packed trading cards with plain navy blue backs, seen from above at an angle, wooden dividers, a small lamp nearby on a dark desk.' },
  { id: 'salle-vide', prompt: 'Wide cinematic view of a large empty tournament hall before opening, long rows of tables covered with plain dark playmats, light haze, ceiling lights turning into soft bokeh.' },
];

/* Le titre se pose à gauche et le chapô en bas : le modèle doit y laisser du calme. */
const COMPOSITION = 'The main subject sits right of center; the left half and the lower third of the frame fade into deep shadow, leaving calm dark space.';

/* La couleur d'accent de la licence (charte.mjs), dite au modèle sans la nommer. */
const TEINTES = {
  pokemon: 'warm golden yellow',
  magic: 'violet purple',
  'one-piece': 'deep crimson red',
  yugioh: 'antique bronze gold',
  lorcana: 'turquoise teal',
  'dragon-ball': 'vivid orange',
  'star-wars': 'icy cyan',
};

export const teinteDe = (categorie) => (Object.hasOwn(TEINTES, categorie) ? TEINTES[categorie] : 'warm golden');

export const sceneDe = (slug) => SCENES_FOND[hachage(`fond:${slug}`) % SCENES_FOND.length];

export const inviteFond = (scene, categorie) => `${scene.prompt} ${COMPOSITION} ${styleAvecAccent(teinteDe(categorie))}`;

/* GitHub masque déjà les secrets, mais un message d'erreur peut en répéter un morceau
   (en-tête refusé, par exemple) : on les retire avant d'écrire quoi que ce soit. */
export function masquer(texte, env = process.env) {
  let t = String(texte);
  for (const nom of FOURNISSEURS.cloudflare.secrets) {
    for (const morceau of String(env[nom] ?? '').split(/\s+/).filter((m) => m.length >= 4)) {
      t = t.split(morceau).join('***');
    }
  }
  return t.replace(/\s+/g, ' ').trim().slice(0, 300);
}

/* Un filtre de contenu peut rendre un aplat (souvent noir) plutôt qu'une erreur : sous
   cet écart-type, ce n'est pas une photo. */
const ECART_TYPE_MINI = 6;

/* Décode l'image reçue et la recadre à chaque format. Tout le travail sur des octets
   venus de l'extérieur se fait ici, là où un échec retombe encore sur le motif. */
export async function recadrer(octets, tailles) {
  const { default: sharp } = await import('sharp');
  const { channels } = await sharp(octets).stats();
  if (Math.max(...channels.slice(0, 3).map((c) => c.stdev)) < ECART_TYPE_MINI) {
    throw new Error('image quasi uniforme, sans doute un filtre de contenu');
  }
  return Promise.all(tailles.map(({ largeur, hauteur }) => sharp(octets)
    .resize(largeur, hauteur, { fit: 'cover' })
    .flatten({ background: FOND })
    .png()
    .toBuffer()));
}

/*
  Renvoie la fonction à appeler pour chaque nouvel article d'un passage ; elle tient le
  compte des images demandées. Elle ne lève jamais : `null` veut dire « motif ».
  Sinon : { scene, fonds }, un PNG par taille demandée, dans le même ordre.
*/
export function creerFondIA({
  env = process.env,
  journal = console.log,
  generer = genererImage,
  maximum = MAX_IMAGES_PAR_PASSAGE,
  delaiMs = DELAI_MS,
} = {}) {
  let appels = 0;
  let arret = '';

  return async function fondIA(slug, categorie, tailles) {
    const renoncer = (raison) => {
      journal(`::warning::${slug} : fond IA indisponible (${raison}), motif SVG à la place.`);
      return null;
    };

    try {
      const manquants = secretsManquants('cloudflare', env);
      if (manquants.length) return renoncer(`secret absent : ${manquants.join(', ')}`);
      if (arret) return renoncer(arret);
      if (appels >= maximum) return renoncer(`plafond de ${maximum} images par passage atteint`);

      const scene = sceneDe(slug);
      const composer = (s) => inviteFond(s, categorie);
      verifierScenes([scene], composer);
      appels += 1;
      const { octets } = await generer('cloudflare', composer(scene), { env, ratio: '4:3', delaiMs });
      return { scene: scene.id, fonds: await recadrer(octets, tailles) };
    } catch (e) {
      if ([401, 403, 429].includes(e?.statut)) arret = `accès ou quota Cloudflare à régler, HTTP ${e.statut}`;
      return renoncer(masquer(e?.message ?? e, env));
    }
  };
}

/*
  Voiles bleu nuit entre la photo et le texte, en fragment SVG : un teint général, puis
  plus dense à gauche (titre), en haut (marque) et en bas (chapô, adresse). La photo
  respire à droite.
*/
export function voiles(largeur, hauteur) {
  const plan = (remplissage) => `<rect width="${largeur}" height="${hauteur}" ${remplissage}/>`;
  return `<defs>
    <linearGradient id="voile-gauche" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${FOND}" stop-opacity="0.78"/>
      <stop offset="55%" stop-color="${FOND}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="${FOND}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="voile-hauteur" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${FOND}" stop-opacity="0.6"/>
      <stop offset="26%" stop-color="${FOND}" stop-opacity="0"/>
      <stop offset="52%" stop-color="${FOND}" stop-opacity="0"/>
      <stop offset="100%" stop-color="${FOND}" stop-opacity="0.9"/>
    </linearGradient>
  </defs>
  ${plan(`fill="${FOND}" fill-opacity="0.4"`)}
  ${plan('fill="url(#voile-gauche)"')}
  ${plan('fill="url(#voile-hauteur)"')}`;
}
