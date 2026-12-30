/*
  Visuels des posts éditoriaux, sur la même charte que les vignettes d'articles
  (scripts/lib/charte.mjs) : fond bleu nuit, halo et filet à la couleur du TCG.

  Modèles choisis par `spec.type` :
    texte   titre et sous-titre sur fond de charte (annonces, humour, coulisses)
    carte   scan d'une carte à côté du texte (cotes, révélations)
    cartes  quatre scans entiers, en ligne sur X, deux par deux sur Instagram
    photo   image de la communauté ou d'un éditeur, crédit obligatoire (sauf sur
            le visuel X d'une photo dont la licence ne l'exige pas)

  Deux formats : `twitter` en paysage 1200×675 (la timeline X rogne un carré),
  `instagram` en portrait 1080×1350 (le format qui occupe le plus d'écran).
*/

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { FOND, ETIQUETTES, accentDe, echapper, decouper } from './charte.mjs';
import { verifierSpec, creditObligatoire } from './visuel-spec.mjs';
import { motif, choisirMotif, hachage } from './motifs.mjs';
import { svgBip, miseEnPage } from './carte-bip.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MARQUE = join(RACINE, 'public', 'assets', 'img', 'logo-icon.png');

export const FORMATS = {
  twitter: { largeur: 1200, hauteur: 675, paysage: true },
  instagram: { largeur: 1080, hauteur: 1350, paysage: false },
};

const POLICE = 'Arial, Helvetica, sans-serif';
const SAUT = '\n  ';

export function etiquetteDe(spec, licence) {
  if (spec.etiquette) return spec.etiquette;
  return ETIQUETTES[licence] || (licence === 'mixte' ? 'Cards-Trading' : '');
}

async function telecharger(url) {
  const rep = await fetch(url, { headers: { 'User-Agent': 'Cards-Trading-Social/1.0' } });
  if (!rep.ok) throw new Error(`Image introuvable (${rep.status}) : ${url}`);
  return Buffer.from(await rep.arrayBuffer());
}

/* En-tête commun : marque et nom, posés en haut à gauche. */
async function enTete(L, H, marge) {
  const marque = await sharp(MARQUE)
    .extract({ left: 23, top: 53, width: 360, height: 407 })
    .resize({ height: Math.round(H * 0.085) })
    .toBuffer();
  const svg = `<text x="${marge + Math.round(H * 0.113)}" y="${Math.round(H * 0.122)}"
        font-family="${POLICE}" font-size="${Math.round(H * 0.037)}"
        font-weight="700" fill="#ffffff" letter-spacing="1">Cards-Trading</text>`;
  return { marque, svg, posMarque: { left: marge, top: Math.round(H * 0.057) } };
}

/* Deux posts au titre différent n'ont ni la même famille de motif ni le même dessin. */
function dessinPour(spec, accent, L, H) {
  const graine = hachage(spec.titre || spec.credit || 'cards-trading');
  return motif(choisirMotif(graine), { graine, accent, largeur: L, hauteur: H });
}

function pastille(x, y, H, accent, libelle, tailleRef) {
  if (!libelle) return '';
  const largeur = Math.round(18 + libelle.length * (tailleRef * 0.32));
  return `<rect x="${x}" y="${y}" width="${largeur}" height="${Math.round(H * 0.05)}"
        rx="${Math.round(H * 0.025)}" fill="${accent}" fill-opacity="0.18"
        stroke="${accent}" stroke-opacity="0.55"/>
  <text x="${x + largeur / 2}" y="${y + Math.round(H * 0.033)}" text-anchor="middle"
        font-family="${POLICE}" font-size="${Math.round(H * 0.024)}" font-weight="700"
        fill="${accent}" letter-spacing="1">${echapper(libelle.toUpperCase())}</text>`;
}

/* Le titre pilote la taille : un titre long descend d'un cran plutôt que de
   déborder ou de partir sur six lignes. */
function titrer(texte, H, largeur, maxLignes, echelle) {
  const paliers = [0.058, 0.048, 0.041, 0.035].map((r) => Math.round(H * r * echelle));
  let taille = paliers[0];
  let lignes = decouper(texte, taille, largeur);
  for (const p of paliers.slice(1)) {
    if (lignes.length <= maxLignes) break;
    taille = p;
    lignes = decouper(texte, taille, largeur);
  }
  return { taille, lignes: lignes.slice(0, maxLignes) };
}

function bloc(lignes, x, yDepart, taille, interligne, extra) {
  return lignes.map((l, i) => `<text x="${x}" y="${yDepart + i * interligne}"
        font-family="${POLICE}" font-size="${taille}" ${extra}>${echapper(l)}</text>`).join(SAUT);
}

function fondEtHalo(L, H, accent, cx = '78%', cy = '18%', dessin = '') {
  return `<defs>
    <radialGradient id="halo" cx="${cx}" cy="${cy}" r="62%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="filet" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${accent}"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="${L}" height="${H}" fill="${FOND}"/>
  ${dessin}
  <rect width="${L}" height="${H}" fill="url(#halo)"/>`;
}

function pied(marge, H, L, largeurFiletRatio = 0.35) {
  const haut = Math.round(H * 0.86);
  return `<rect x="${marge}" y="${haut}" width="${Math.round(L * largeurFiletRatio)}" height="4" rx="2" fill="url(#filet)"/>
  <text x="${marge}" y="${haut + Math.round(H * 0.062)}" font-family="${POLICE}"
        font-size="${Math.round(H * 0.028)}" fill="#ffffff" fill-opacity="0.62">cards-trading.com</text>`;
}

/* ── Modèle « texte » ──────────────────────────────────────── */

async function modeleTexte(spec, licence, format) {
  const { largeur: L, hauteur: H, paysage } = format;
  const accent = accentDe(licence);
  const marge = Math.round(L * 0.083);
  const utile = L - marge * 2;
  const echelle = paysage ? 1.45 : 1;

  const { taille, lignes } = titrer(spec.titre, H, utile, paysage ? 4 : 6, echelle);
  const interligne = Math.round(taille * 1.25);
  const hautTitre = Math.round(H * (paysage ? 0.4 : 0.34)) + taille;
  const basTitre = hautTitre + (lignes.length - 1) * interligne;

  const tailleSous = Math.round(H * (paysage ? 0.04 : 0.028));
  const sous = decouper(spec.sous_titre || '', tailleSous, utile, 0.5).slice(0, paysage ? 2 : 5);
  const hautSous = basTitre + Math.round(H * (paysage ? 0.09 : 0.06));
  const t = await enTete(L, H, marge);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}">
  ${fondEtHalo(L, H, accent, '78%', '18%', dessinPour(spec, accent, L, H))}
  ${t.svg}
  ${pastille(marge, Math.round(H * (paysage ? 0.235 : 0.21)), H, accent, etiquetteDe(spec, licence), taille)}
  ${bloc(lignes, marge, hautTitre, taille, interligne, 'font-weight="700" fill="#ffffff"')}
  ${bloc(sous, marge, hautSous, tailleSous, Math.round(tailleSous * 1.45), 'fill="#ffffff" fill-opacity="0.66"')}
  ${pied(marge, H, L)}
</svg>`;

  return sharp(Buffer.from(svg)).composite([{ input: t.marque, ...t.posMarque }]);
}

/* ── Modèle « carte » ──────────────────────────────────────── */

async function modeleCarte(spec, licence, format) {
  const { largeur: L, hauteur: H, paysage } = format;
  const accent = accentDe(licence);
  const marge = Math.round(L * 0.083);

  /* Scan recadré en boîte : les cartes ont un ratio fixe, on ne le déforme
     jamais, on fixe la hauteur et la largeur suit. */
  const hCarte = Math.round(H * (paysage ? 0.66 : 0.44));
  const scan = await sharp(await telecharger(spec.image)).resize({ height: hCarte }).png().toBuffer();
  const meta = await sharp(scan).metadata();

  const xCarte = paysage ? marge : Math.round((L - meta.width) / 2);
  const yCarte = Math.round(H * 0.2);

  const xTexte = paysage ? xCarte + meta.width + Math.round(L * 0.06) : marge;
  const utile = L - xTexte - marge;
  const { taille, lignes } = titrer(spec.titre, H, utile, paysage ? 4 : 3, paysage ? 1.1 : 0.85);
  const interligne = Math.round(taille * 1.25);
  const hautTitre = paysage ? Math.round(H * 0.36) + taille : yCarte + hCarte + Math.round(H * 0.075);

  const tailleSous = Math.round(H * (paysage ? 0.04 : 0.026));
  const sous = decouper(spec.sous_titre || '', tailleSous, utile, 0.5).slice(0, paysage ? 3 : 2);
  const hautSous = hautTitre + (lignes.length - 1) * interligne + Math.round(H * (paysage ? 0.08 : 0.05));
  const t = await enTete(L, H, marge);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}">
  ${fondEtHalo(L, H, accent, paysage ? '30%' : '50%', '45%', dessinPour(spec, accent, L, H))}
  ${t.svg}
  ${paysage ? pastille(xTexte, Math.round(H * 0.25), H, accent, etiquetteDe(spec, licence), taille) : ''}
  ${bloc(lignes, xTexte, hautTitre, taille, interligne, 'font-weight="700" fill="#ffffff"')}
  ${bloc(sous, xTexte, hautSous, tailleSous, Math.round(tailleSous * 1.45), 'fill="#ffffff" fill-opacity="0.66"')}
  ${pied(marge, H, L, 0.3)}
</svg>`;

  return sharp(Buffer.from(svg)).composite([
    { input: t.marque, ...t.posMarque },
    { input: scan, left: xCarte, top: yCarte },
  ]);
}

/* ── Modèle « cartes » ─────────────────────────────────────── */

/* Quatre scans entiers sous une ligne de titre : en ligne sur X, deux par deux
   sur Instagram. Les scans gardent leur ratio, centrés dans leur case. */
async function modeleCartes(spec, licence, format) {
  const { largeur: L, hauteur: H, paysage } = format;
  const accent = accentDe(licence);
  const marge = Math.round(L * (paysage ? 0.042 : 0.083));
  const colonnes = paysage ? 4 : 2;
  const rangees = 4 / colonnes;
  const ecart = Math.round(L * 0.02);
  const haut = Math.round(H * (paysage ? 0.285 : 0.235));
  const bas = Math.round(H * 0.845);
  const hCarte = Math.floor((bas - haut - ecart * (rangees - 1)) / rangees);
  const lCase = Math.floor((L - marge * 2 - ecart * (colonnes - 1)) / colonnes);

  const scans = await Promise.all(spec.images.map(async (u) =>
    sharp(await telecharger(u)).resize(lCase, hCarte, { fit: 'inside' }).png().toBuffer({ resolveWithObject: true })));
  const pas = Math.max(...scans.map((s) => s.info.width)) + ecart;
  const depart = Math.round((L - (pas * colonnes - ecart)) / 2);
  const poses = scans.map((s, i) => ({
    input: s.data,
    left: depart + (i % colonnes) * pas,
    top: haut + Math.floor(i / colonnes) * (hCarte + ecart),
  }));

  /* Une seule ligne : la taille descend jusqu'à ce que le titre tienne. */
  let taille = Math.round(H * (paysage ? 0.062 : 0.042));
  while (taille > 20 && decouper(spec.titre, taille, L - marge * 2).length > 1) taille -= 2;
  const t = await enTete(L, H, marge);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}">
  ${fondEtHalo(L, H, accent, '50%', '50%', dessinPour(spec, accent, L, H))}
  ${t.svg}
  ${bloc([spec.titre], marge, Math.round(H * (paysage ? 0.245 : 0.205)), taille, taille, 'font-weight="700" fill="#ffffff"')}
  ${pied(marge, H, L)}
</svg>`;
  return sharp(Buffer.from(svg)).composite([{ input: t.marque, ...t.posMarque }, ...poses]);
}

/* ── Modèle « photo » ──────────────────────────────────────── */

/* Placement du modèle photo, séparé du rendu pour se tester sans image.

   Instagram : la photo est centrée verticalement, avec du flou au-dessus et en
   dessous (choix de Julian, 14/10/2026), sans jamais descendre dans la bande du
   texte ; le voile commence sous la photo, qu'il n'assombrit plus. Une photo en
   portrait remplit la hauteur et reste donc collée en haut. X : la photo en
   haut, le voile mord sur son bas, comme avant.

   La légende remonte si sa dernière ligne descendrait sur celle du crédit : un
   titre de deux lignes sur X chevauchait le crédit (vu le 14/10/2026). */
const tailleCreditPhoto = (format) => Math.round(format.hauteur * (format.paysage ? 0.04 : 0.026));

export function dispositionPhoto(format, hPhoto, nLignes) {
  const { hauteur: H, paysage } = format;
  const bande = Math.round(H * 0.16);
  const tailleCredit = tailleCreditPhoto(format);
  const interligne = Math.round(tailleCredit * 1.4);
  const yPhoto = paysage ? 0 : Math.min(Math.round((H - hPhoto) / 2), H - bande - hPhoto);
  const debutVoile = paysage ? H - bande * 2 : yPhoto + hPhoto;
  const yBas = H - Math.round(bande * 0.2);
  const yLegendeHabituel = H - bande + Math.round(tailleCredit * 1.9);
  const plafond = yBas - Math.round(tailleCredit * 1.2);
  const yLegende = Math.min(yLegendeHabituel, plafond - Math.max(0, nLignes - 1) * interligne);
  const yFilet = H - bande + 4 - (yLegendeHabituel - yLegende);
  return { bande, tailleCredit, interligne, yPhoto, debutVoile, yBas, yLegende, yFilet };
}

async function modelePhoto(spec, licence, format, reseau) {
  const { largeur: L, hauteur: H } = format;
  const accent = accentDe(licence);
  const marge = Math.round(L * 0.05);
  if (!spec.credit) throw new Error('Visuel photo sans crédit : refusé (règle : toujours créditer).');
  const credit = reseau === 'twitter' && !creditObligatoire(spec) ? '' : spec.credit;

  /* Une photo de la communauté peut avoir n'importe quel ratio. Recadrer d'office
     coupe les visages ou la carte : on garde l'image ENTIÈRE, posée sur une
     version floutée d'elle-même qui remplit le cadre. */
  const source = await telecharger(spec.image);
  const arriere = await sharp(source).resize(L, H, { fit: 'cover' }).modulate({ brightness: 0.45 }).blur(24).toBuffer();
  const devant = await sharp(source).resize(L, Math.round(H * 0.84), { fit: 'inside' }).toBuffer({ resolveWithObject: true });

  const legende = spec.titre
    ? decouper(spec.titre, tailleCreditPhoto(format) * 1.15, L - marge * 2).slice(0, 2)
    : [];
  const d = dispositionPhoto(format, devant.info.height, legende.length);
  const fond = await sharp(arriere)
    .composite([{ input: devant.data, top: d.yPhoto, left: Math.round((L - devant.info.width) / 2) }])
    .png().toBuffer();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}">
  <defs>
    <linearGradient id="voile" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${FOND}" stop-opacity="0"/>
      <stop offset="100%" stop-color="${FOND}" stop-opacity="0.92"/>
    </linearGradient>
  </defs>
  <rect y="${d.debutVoile}" width="${L}" height="${H - d.debutVoile}" fill="url(#voile)"/>
  <rect x="${marge}" y="${d.yFilet}" width="${Math.round(L * 0.12)}" height="4" rx="2" fill="${accent}"/>
  ${bloc(legende, marge, d.yLegende, Math.round(d.tailleCredit * 1.15), d.interligne, 'font-weight="700" fill="#ffffff"')}
  ${credit ? `<text x="${marge}" y="${d.yBas}" font-family="${POLICE}"
        font-size="${d.tailleCredit}" fill="#ffffff" fill-opacity="0.78">Photo : ${echapper(credit)}</text>` : ''}
  <text x="${L - marge}" y="${d.yBas}" text-anchor="end" font-family="${POLICE}"
        font-size="${d.tailleCredit}" font-weight="700" fill="#ffffff" fill-opacity="0.9">cards-trading.com</text>
</svg>`;

  return sharp(fond).composite([{ input: Buffer.from(svg) }]);
}

/* ── Point d'entrée ────────────────────────────────────────── */

/* ── Modèle « bip » (Build in Public) ──────────────────────── */

/* La carte numérotée du set, dessinée par carte-bip.mjs ; seule l'incrustation
   du logo demande sharp, d'où ce court relais. */
async function modeleBip(spec, licence, format) {
  const m = miseEnPage(format);
  const t = await enTete(format.largeur, format.hauteur, m.xEntete);
  return sharp(Buffer.from(svgBip(spec, format, t.svg))).composite([{ input: t.marque, ...t.posMarque }]);
}

const MODELES = { texte: modeleTexte, carte: modeleCarte, cartes: modeleCartes, photo: modelePhoto, bip: modeleBip };

/* Renvoie le PNG en mémoire ; l'appelant décide où l'écrire. */
export async function genererVisuel(spec, licence, reseau) {
  verifierSpec(spec);
  const format = FORMATS[reseau];
  if (!format) throw new Error(`Réseau inconnu : ${reseau}`);
  const image = await MODELES[spec.type](spec, licence, format, reseau);
  return image.png({ compressionLevel: 9 }).toBuffer();
}
