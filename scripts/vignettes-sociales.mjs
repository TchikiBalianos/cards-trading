/**
 * Génère les vignettes sociales de chaque article de blog.
 *
 * Instagram et TikTok REFUSENT les posts sans média (vérifié via l'API
 * Buffer), et le `heroImage` des articles n'est qu'un logo de TCG :
 * insuffisant. Deux formats sont produits :
 *   - 1080×1080 pour Instagram et TikTok ;
 *   - 1200×630 pour og:image, format attendu par X et Facebook.
 *
 * Fond d'un NOUVEL article (aucune vignette encore) : une image d'ambiance générée
 * par IA, Cloudflare Workers AI (scripts/lib/fond-ia.mjs), sous des voiles bleu nuit.
 *
 * Repli, et fond de tout le reste : un MOTIF GÉNÉRATIF dessiné en SVG
 * (scripts/lib/motifs.mjs), huit familles choisies et déclinées par le slug, à la
 * couleur d'accent de la licence. Sans réseau ni clé, et le même slug redonne toujours
 * la même image. Secret absent ou toute erreur de Cloudflare y retombe avec un
 * avertissement : une publication ne dépend jamais d'un service tiers pour un fond
 * (leçon de Pollinations.ai, tombé le 29 septembre 2026).
 *
 *   node scripts/vignettes-sociales.mjs            # ne génère que le manquant
 *   node scripts/vignettes-sociales.mjs --slug=a,b # seulement ces articles
 *   node scripts/vignettes-sociales.mjs --force    # tout régénérer
 *
 * ⚠️ Régénérer un article DÉJÀ publié change l'image sous la même URL, alors que
 * /assets/ est servi en cache immuable d'un an : personne ne la reverrait. Ne
 * pas utiliser --force sur l'existant sans changer l'URL (voir CLAUDE.md).
 *
 * Pour un article corrigé après publication : `vignetteVersion: 2` dans son
 * frontmatter, sans --force. Le fichier prend le suffixe `-v2`, l'ancien reste. Il
 * porte le motif : c'est aussi le moyen d'écarter un fond IA raté.
 *
 * Sortie : public/assets/social/<slug>[-vN][-og].png, servi en URL publique —
 * ce dont Buffer a besoin pour récupérer le média.
 */

import sharp from 'sharp';
import { readFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BLEU, FOND, ETIQUETTES, COULEURS, echapper, decouper } from './lib/charte.mjs';
import { motif, choisirMotif, hachage } from './lib/motifs.mjs';
import { nomVignette, aDejaUneVignette } from './lib/vignette-article.mjs';
import { creerFondIA, masquer, voiles } from './lib/fond-ia.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOSSIER_BLOG = join(RACINE, 'src', 'content', 'blog');
/* VIGNETTES_SORTIE : pour juger un rendu ailleurs que dans public/, sans écraser
   une vignette publiée (cache immuable d'un an). */
const SORTIE = process.env.VIGNETTES_SORTIE || join(RACINE, 'public', 'assets', 'social');
const MARQUE = join(RACINE, 'public', 'assets', 'img', 'logo-icon.png');
const FORCER = process.argv.includes('--force');
const DEMANDES = (process.argv.find((a) => a.startsWith('--slug=')) || '')
  .slice('--slug='.length).split(',').map((s) => s.trim()).filter(Boolean);

const COTE = 1080;

function lireFrontmatter(chemin) {
  const m = readFileSync(chemin, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const champs = {};
  for (const ligne of m[1].split(/\r?\n/)) {
    const p = ligne.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (p) champs[p[1]] = p[2].trim().replace(/^["']|["']$/g, '');
  }
  return champs;
}

/*
  Deux formats, un seul dessin.

  - carré 1080×1080 pour Instagram et TikTok ;
  - paysage 1200×630 pour og:image, format attendu par X et Facebook.
    Un carré y serait rogné au centre, coupant le titre.

  Les positions sont proportionnelles à la toile plutôt que codées en dur,
  sans quoi la version paysage déborderait par le bas.
*/
/* Séparateur des lignes de <text> dans le SVG. Sorti en constante et
   construit sans échappement : imbriqué dans un gabarit littéral, un
   saut de ligne échappé se lit mal et se casse au moindre outil qui
   retouche le fichier. */
const SAUT = String.fromCharCode(10) + '  ';

const FORMATS = [
  { suffixe: '', largeur: 1080, hauteur: 1080, maxLignesTitre: 5, maxLignesChapo: 3 },
  { suffixe: '-og', largeur: 1200, hauteur: 630, maxLignesTitre: 3, maxLignesChapo: 2 },
];

/* Le grain d'une photo fait peser un PNG plein de 0,8 à 1,3 Mo (mesuré le 6 décembre 2026
   sur trois vignettes) ; réduit à une palette, 0,2 à 0,3 Mo, sans bande visible sous les
   voiles. Réservé aux fonds IA : le motif garde son encodage, donc ses octets. */
const PNG_PHOTO = { compressionLevel: 9, palette: true, quality: 95, effort: 7 };

/* Graine dérivée du slug : la même vignette régénérée donne le même fond,
   deux articles différents en donnent deux. Sans ça, chaque exécution
   produirait une image différente pour un contenu identique. */
function graineDe(slug) {
  return hachage(slug);
}

/* `fond` : PNG déjà recadré aux dimensions du format (image IA). Sans lui, le motif. */
async function vignette(slug, fm, format, fond) {
  const { largeur: L, hauteur: H, suffixe, maxLignesTitre, maxLignesChapo } = format;
  const categorie = ETIQUETTES[fm.category] || fm.category || '';
  const accent = COULEURS[fm.category] || BLEU;

  const marge = Math.round(L * 0.083);
  const utile = L - marge * 2;

  /* Le titre pilote la taille : un titre long descend d'un cran plutôt
     que de déborder ou de partir sur six lignes. */
  const paliers = [0.058, 0.048, 0.041, 0.035].map((r) => Math.round(H * r));
  let taille = paliers[0];
  let lignes = decouper(fm.title, taille, utile);
  for (const p of paliers.slice(1)) {
    if (lignes.length <= maxLignesTitre) break;
    taille = p;
    lignes = decouper(fm.title, taille, utile);
  }
  lignes = lignes.slice(0, maxLignesTitre);

  const interligne = Math.round(taille * 1.25);
  const hautTitre = Math.round(H * 0.34) + taille;

  /* Le chapô occupe le bas, resté vide dans la première version : le bloc
     de titre s'arrêtait bien avant le filet. */
  const basTitre = hautTitre + (lignes.length - 1) * interligne;
  const tailleChapo = Math.round(H * 0.028);
  const chapo = decouper(fm.description || '', tailleChapo, utile, 0.5).slice(0, maxLignesChapo);
  const hautChapo = basTitre + Math.round(H * 0.06);

  const largeurPastille = Math.round(18 + categorie.length * (taille * 0.32));
  const hautPastille = Math.round(H * 0.21);
  const hautPied = Math.round(H * 0.86);

  const graine = graineDe(slug);
  /* Sur une photo, le SVG ne porte plus de fond opaque mais des voiles, et les textes
     discrets (chapô, adresse) montent d'un cran pour rester lisibles. */
  const habillage = fond
    ? voiles(L, H)
    : `<rect width="${L}" height="${H}" fill="${FOND}"/>
  ${motif(choisirMotif(graine), { graine, accent, largeur: L, hauteur: H })}`;
  const opaciteChapo = fond ? 0.86 : 0.66;
  const opacitePied = fond ? 0.8 : 0.62;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}">
  <defs>
    <radialGradient id="halo" cx="78%" cy="18%" r="62%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="filet" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${accent}"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </linearGradient>
  </defs>

  ${habillage}
  <rect width="${L}" height="${H}" fill="url(#halo)"/>

  <text x="${marge + Math.round(H * 0.113)}" y="${Math.round(H * 0.122)}"
        font-family="Arial, Helvetica, sans-serif" font-size="${Math.round(H * 0.037)}"
        font-weight="700" fill="#ffffff" letter-spacing="1">Cards-Trading</text>

  <rect x="${marge}" y="${hautPastille}" width="${largeurPastille}" height="${Math.round(H * 0.05)}"
        rx="${Math.round(H * 0.025)}" fill="${accent}" fill-opacity="0.18"
        stroke="${accent}" stroke-opacity="0.55"/>
  <text x="${marge + largeurPastille / 2}" y="${hautPastille + Math.round(H * 0.033)}"
        text-anchor="middle" font-family="Arial, Helvetica, sans-serif"
        font-size="${Math.round(H * 0.024)}" font-weight="700" fill="${accent}"
        letter-spacing="1">${echapper(categorie.toUpperCase())}</text>

  ${lignes.map((l, i) => `<text x="${marge}" y="${hautTitre + i * interligne}"
        font-family="Arial, Helvetica, sans-serif" font-size="${taille}"
        font-weight="700" fill="#ffffff">${echapper(l)}</text>`).join(SAUT)}

  ${chapo.map((l, i) => `<text x="${marge}" y="${hautChapo + i * Math.round(tailleChapo * 1.45)}"
        font-family="Arial, Helvetica, sans-serif" font-size="${tailleChapo}"
        fill="#ffffff" fill-opacity="${opaciteChapo}">${echapper(l)}</text>`).join(SAUT)}

  <rect x="${marge}" y="${hautPied}" width="${Math.round(L * 0.35)}" height="4" rx="2" fill="url(#filet)"/>
  <text x="${marge}" y="${hautPied + Math.round(H * 0.062)}"
        font-family="Arial, Helvetica, sans-serif" font-size="${Math.round(H * 0.028)}"
        fill="#ffffff" fill-opacity="${opacitePied}">cards-trading.com</text>
</svg>`;

  /* Marque cadrée comme pour les logos sociaux : logo-icon.png porte une
     marge transparente qui, prise telle quelle, laissait un fragment du
     « C » détaché à droite. Mêmes coordonnées que dans CLAUDE.md. */
  const marque = await sharp(MARQUE)
    .extract({ left: 23, top: 53, width: 360, height: 407 })
    .resize({ height: Math.round(H * 0.085) })
    .toBuffer();

  const logo = { input: marque, left: marge, top: Math.round(H * 0.057) };
  const toile = fond
    ? sharp(fond).composite([{ input: Buffer.from(svg) }, logo])
    : sharp(Buffer.from(svg)).composite([logo]);

  await toile
    .png(fond ? PNG_PHOTO : { compressionLevel: 9 })
    .toFile(join(SORTIE, nomVignette(slug, fm.vignetteVersion, suffixe)));
}

/* ── Exécution ─────────────────────────────────────────── */

mkdirSync(SORTIE, { recursive: true });

const articles = readdirSync(DOSSIER_BLOG)
  .filter((f) => /\.mdx?$/.test(f))
  .map((f) => ({ slug: f.replace(/\.mdx?$/, ''), fm: lireFrontmatter(join(DOSSIER_BLOG, f)) }))
  .filter((a) => a.fm && a.fm.draft !== 'true' && a.fm.title);

const inconnus = DEMANDES.filter((s) => !articles.some((a) => a.slug === s));
if (inconnus.length) {
  console.log(`::error::Article inconnu ou encore en brouillon : ${inconnus.join(', ')}`);
  process.exit(1);
}

/* Relevé AVANT toute génération : il dit quels articles sont nouveaux. */
const presentes = readdirSync(SORTIE);
const fondIA = creerFondIA();

let faites = 0;
for (const a of articles) {
  if (DEMANDES.length && !DEMANDES.includes(a.slug)) continue;
  const aFaire = FORMATS.filter((fo) => FORCER || !existsSync(join(SORTIE, nomVignette(a.slug, a.fm.vignetteVersion, fo.suffixe))));
  if (aFaire.length === 0) continue;

  const ia = aDejaUneVignette(a.slug, presentes) ? null : await fondIA(a.slug, a.fm.category, aFaire);

  /* Les lignes ne s'écrivent qu'une fois les deux formats rendus : un journal ne doit pas
     annoncer un fond IA que le repli vient de remplacer. */
  const rendre = async (fonds) => {
    const lignes = [];
    for (const [i, format] of aFaire.entries()) {
      await vignette(a.slug, a.fm, format, fonds?.fonds[i]);
      const habillage = fonds ? `fond IA ${fonds.scene}` : `motif ${choisirMotif(graineDe(a.slug))}`;
      lignes.push(`✅ ${nomVignette(a.slug, a.fm.vignetteVersion, format.suffixe)} (${format.largeur}×${format.hauteur}) ${habillage}`);
    }
    for (const ligne of lignes) console.log(ligne);
  };

  /* Le fond IA ne doit jamais empêcher la vignette : si son rendu échoue, les deux
     formats sont refaits au motif (ils n'existent pas encore côté public). */
  try {
    await rendre(ia);
  } catch (e) {
    if (!ia) throw e;
    console.log(`::warning::${a.slug} : rendu avec le fond IA impossible (${masquer(e?.message ?? e)}), motif SVG à la place.`);
    await rendre(null);
  }
  faites += aFaire.length;
}

console.log(
  faites === 0
    ? `Rien à générer (${articles.length} article(s) déjà couverts).`
    : `${faites} vignette(s) générée(s) sur ${articles.length} article(s).`
);
