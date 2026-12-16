/*
  Maquettes des nouveaux modèles de visuels (phase 2 du plan de com autonome) :

    avant-apres   relevé de cote : moyenne 30 j → cote du jour, scan de la carte
    carrousel     top des hausses en 4 diapos Instagram (couverture + 1 carte/diapo)
    boucle        compteur de cote de 5 s avec reflet holo : MP4 (reel, X, Facebook)
                  et GIF léger (essai d'envoi vers X via Buffer)

  Données réelles, jamais inventées : le podium international du 19 novembre 2026
  (data/cotes/podiums-hebdo.json), cote Cardmarket lue par TCGdex, scans TCGdex.

    node scripts/maquettes-visuels.mjs              # tout
    node scripts/maquettes-visuels.mjs --sans-boucle

  Sorties dans data/visuels/maquettes/. Le scan est téléchargé au rendu : le script
  tourne sur l'agent GitHub (maquettes-visuels.yml), où assets.tcgdex.net répond.
  Une boucle demande ffmpeg (présent sur ubuntu-latest).
*/

import { readFile, mkdir, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { FOND, accentDe, echapper } from './lib/charte.mjs';
import { motif, choisirMotif, hachage } from './lib/motifs.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SORTIE = join(RACINE, 'data', 'visuels', 'maquettes');
const MARQUE = join(RACINE, 'public', 'assets', 'img', 'logo-icon.png');
const POLICE = 'Arial, Helvetica, sans-serif';
const VERT = '#22c55e';
const DATE_PODIUM = '2026-11-19';
const LICENCE = 'pokemon';

const euros = (v) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .format(v).replace(/ | /g, ' ') + ' €';
const dateFr = (iso) => iso.slice(0, 10).split('-').reverse().join('/');

/* Aperçu hors réseau (poste ou conteneur sans accès à TCGdex) : SCAN_ESSAI=<png>
   remplace tous les scans par une image locale. Jamais committé ainsi. */
async function telecharger(url) {
  if (process.env.SCAN_ESSAI) return readFile(process.env.SCAN_ESSAI);
  const rep = await fetch(url, { headers: { 'User-Agent': 'Cards-Trading-Social/1.0' } });
  if (!rep.ok) throw new Error(`Scan introuvable (${rep.status}) : ${url}`);
  return Buffer.from(await rep.arrayBuffer());
}

/* Le scan entre dans le SVG en data URI : le reflet holo se découpe ainsi
   exactement sur la carte, coins arrondis compris. */
async function scanDataUri(url, hauteur) {
  const png = await sharp(await telecharger(url)).resize({ height: hauteur }).png().toBuffer();
  const { width } = await sharp(png).metadata();
  return { uri: `data:image/png;base64,${png.toString('base64')}`, largeur: width, hauteur };
}

async function logo(H) {
  return sharp(MARQUE)
    .extract({ left: 23, top: 53, width: 360, height: 407 })
    .resize({ height: Math.round(H * 0.07) })
    .png()
    .toBuffer();
}

function fond(L, H, accent, graine, cx = '78%', cy = '18%') {
  const g = hachage(graine);
  return `<defs>
    <radialGradient id="halo" cx="${cx}" cy="${cy}" r="62%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${L}" height="${H}" fill="${FOND}"/>
  ${motif(choisirMotif(g), { graine: g, accent, largeur: L, hauteur: H })}
  <rect width="${L}" height="${H}" fill="url(#halo)"/>`;
}

const t = (x, y, taille, texte, extra = '') =>
  `<text x="${x}" y="${y}" font-family="${POLICE}" font-size="${taille}" ${extra}>${echapper(texte)}</text>`;

function enTete(H, marge) {
  return t(marge + Math.round(H * 0.095), Math.round(H * 0.098), Math.round(H * 0.032), 'Cards-Trading',
    'font-weight="700" fill="#ffffff" letter-spacing="1"');
}

function pastille(x, y, H, accent, libelle) {
  const taille = Math.round(H * 0.024);
  const largeur = Math.round(libelle.length * taille * 0.68 + taille * 1.6);
  return `<rect x="${x}" y="${y}" width="${largeur}" height="${Math.round(H * 0.05)}" rx="${Math.round(H * 0.025)}"
        fill="${accent}" fill-opacity="0.18" stroke="${accent}" stroke-opacity="0.55"/>
  ${t(x + largeur / 2, y + Math.round(H * 0.034), taille, libelle.toUpperCase(),
    `text-anchor="middle" font-weight="700" fill="${accent}" letter-spacing="1"`)}`;
}

/* Carte posée, avec ombre et, en option, le balayage de lumière (0 → 1). */
function carte(scan, x, y, { reflet = null, rotation = 0, id = 'c' } = {}) {
  const { largeur: w, hauteur: h, uri } = scan;
  const r = Math.round(w * 0.045);
  const cx = x + w / 2;
  const cy = y + h / 2;
  let holo = '';
  if (reflet !== null) {
    const pos = -0.6 + reflet * 2.2; // la bande traverse la carte de part en part
    holo = `<linearGradient id="holo-${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="${Math.max(0, pos - 0.18)}" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="${Math.min(1, Math.max(0, pos))}" stop-color="#ffffff" stop-opacity="0.42"/>
        <stop offset="${Math.min(1, pos + 0.18)}" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#holo-${id})"
            style="mix-blend-mode:screen"/>`;
  }
  return `<g transform="rotate(${rotation} ${cx} ${cy})">
    <rect x="${x + 10}" y="${y + 16}" width="${w}" height="${h}" rx="${r}" fill="#000000" fill-opacity="0.45"/>
    <clipPath id="clip-${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>
    <image x="${x}" y="${y}" width="${w}" height="${h}" href="${uri}" clip-path="url(#clip-${id})"/>
    ${holo}
  </g>`;
}

/* Paysage : source à gauche, site à droite. Portrait : la source est trop
   longue pour partager la ligne, le site passe dessous. */
function pied(L, H, marge, source) {
  if (L < H) {
    return `${t(marge, Math.round(H * 0.91), Math.round(H * 0.019), source, 'fill="#ffffff" fill-opacity="0.55"')}
  ${t(marge, Math.round(H * 0.945), Math.round(H * 0.021), 'cards-trading.com', 'fill="#ffffff" fill-opacity="0.75"')}`;
  }
  const y = Math.round(H * 0.925);
  return `${t(marge, y, Math.round(H * 0.022), source, 'fill="#ffffff" fill-opacity="0.55"')}
  ${t(L - marge, y, Math.round(H * 0.024), 'cards-trading.com', 'text-anchor="end" fill="#ffffff" fill-opacity="0.75"')}`;
}

async function rendre(svg, L, H, marge, fichier) {
  const marque = await logo(H);
  const img = sharp(Buffer.from(svg)).composite([{ input: marque, left: marge, top: Math.round(H * 0.045) }]);
  if (fichier) await img.png().toFile(join(SORTIE, fichier));
  return img.png().toBuffer();
}

/* ── Avant / après d'une cote ─────────────────────────────── */

function blocPrix(x, y, H, c, progres, accent, alignement = 'start') {
  const valeur = c.reference + (c.actuel - c.reference) * progres;
  const fini = progres >= 1;
  const tl = Math.round(H * 0.026);
  const tp = Math.round(H * 0.07);
  const ecart = Math.round(H * 0.13);
  return `${t(x, y, tl, 'MOYENNE 30 JOURS', `fill="#ffffff" fill-opacity="0.55" letter-spacing="1" text-anchor="${alignement}"`)}
  ${t(x, y + Math.round(tp * 0.95), Math.round(tp * 0.7), euros(c.reference), `fill="#ffffff" fill-opacity="0.6" text-anchor="${alignement}"`)}
  ${t(x, y + ecart + Math.round(tp * 0.35), tl, 'COTE DU JOUR', `fill="${fini ? VERT : accent}" letter-spacing="1" text-anchor="${alignement}"`)}
  ${t(x, y + ecart + Math.round(tp * 1.3), tp, euros(valeur), `font-weight="700" fill="#ffffff" text-anchor="${alignement}"`)}`;
}

/* Portrait : les deux prix côte à côte, l'écart se lit de gauche à droite. */
function blocPrixColonnes(x1, x2, y, H, c, progres, accent) {
  const valeur = c.reference + (c.actuel - c.reference) * progres;
  const tl = Math.round(H * 0.02);
  return `${t(x1, y, tl, 'MOYENNE 30 JOURS', 'fill="#ffffff" fill-opacity="0.55" letter-spacing="1"')}
  ${t(x1, y + Math.round(H * 0.06), Math.round(H * 0.045), euros(c.reference), 'fill="#ffffff" fill-opacity="0.6"')}
  ${t(x2, y, tl, 'COTE DU JOUR', `fill="${progres >= 1 ? VERT : accent}" letter-spacing="1"`)}
  ${t(x2, y + Math.round(H * 0.06), Math.round(H * 0.055), euros(valeur), 'font-weight="700" fill="#ffffff"')}`;
}

function badge(x, y, H, texte, echelle = 1) {
  const taille = Math.round(H * 0.05 * echelle);
  const largeur = Math.round(texte.length * taille * 0.62 + taille * 1.2);
  const haut = Math.round(taille * 1.6);
  return `<g transform="translate(${x} ${y})">
    <rect width="${largeur}" height="${haut}" rx="${haut / 2}" fill="${VERT}" fill-opacity="0.16" stroke="${VERT}" stroke-width="2"/>
    ${t(largeur / 2, Math.round(haut * 0.7), taille, texte, `text-anchor="middle" font-weight="700" fill="${VERT}"`)}
  </g>`;
}

async function avantApres(c, scanX, scanIG, { progres = 1, reflet = null, fichierX, fichierIG } = {}) {
  const accent = accentDe(LICENCE);
  const source = `Cardmarket via TCGdex · relevé du ${dateFr(c.maj)} · illus. ${c.illustrator}`;
  const variation = `+${c.variation} %`;
  const montrerBadge = progres >= 1;
  const sorties = {};

  if (scanX) {
    const L = 1200, H = 675, m = 70;
    const xC = m + 10, yC = Math.round(H * 0.17);
    const xT = xC + scanX.largeur + 70;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}">
      ${fond(L, H, accent, c.id, '28%', '50%')}
      ${enTete(H, m)}
      ${carte(scanX, xC, yC, { reflet, id: 'x' })}
      ${pastille(xT, Math.round(H * 0.17), H, accent, `Pokémon · ${c.refLongue}`)}
      ${t(xT, Math.round(H * 0.33), Math.round(H * 0.065), c.affichage, 'font-weight="700" fill="#ffffff"')}
      ${blocPrix(xT, Math.round(H * 0.44), H, c, progres, accent)}
      ${montrerBadge ? badge(xT + 250, Math.round(H * 0.61), H, variation) : ''}
      ${pied(L, H, m, source)}
    </svg>`;
    sorties.x = await rendre(svg, L, H, m, fichierX);
  }

  if (scanIG) {
    const L = 1080, H = 1350, m = 80;
    const xC = Math.round((L - scanIG.largeur) / 2), yC = Math.round(H * 0.15);
    const yT = yC + scanIG.hauteur + Math.round(H * 0.07);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}">
      ${fond(L, H, accent, c.id, '50%', '32%')}
      ${enTete(H, m)}
      ${carte(scanIG, xC, yC, { reflet, id: 'ig' })}
      ${t(m, yT, Math.round(H * 0.045), c.affichage, 'font-weight="700" fill="#ffffff"')}
      ${t(m, yT + Math.round(H * 0.035), Math.round(H * 0.022), `${c.set} · ${c.refLongue}`, 'fill="#ffffff" fill-opacity="0.6"')}
      ${blocPrixColonnes(m, L / 2, Math.round(H * 0.70), H, c, progres, accent)}
      ${montrerBadge ? badge(L / 2, Math.round(H * 0.775), H, variation, 0.9) : ''}
      ${pied(L, H, m, source)}
    </svg>`;
    sorties.ig = await rendre(svg, L, H, m, fichierIG);
  }
  return sorties;
}

/* ── Carrousel Instagram ──────────────────────────────────── */

async function carrousel(entree) {
  const accent = accentDe(LICENCE);
  const L = 1080, H = 1350, m = 80;
  const total = entree.podium.length + 1;
  const jour = Number(entree.date.slice(8, 10));
  const mois = new Intl.DateTimeFormat('fr-FR', { month: 'long' }).format(new Date(entree.date));
  const sousTitre = `Cartes Pokémon françaises · semaine du ${jour} ${mois}`;
  const source = 'Cote du jour contre moyenne 30 j · Cardmarket via TCGdex';
  const compteur = (n) => t(L - m, Math.round(H * 0.098), Math.round(H * 0.024), `${n}/${total}`,
    'text-anchor="end" fill="#ffffff" fill-opacity="0.6"');

  // Couverture : les trois cartes en éventail.
  const petits = await Promise.all(entree.podium.map((c) => scanDataUri(c.image, Math.round(H * 0.4))));
  const w = petits[0].largeur;
  const base = Math.round((L - w) / 2);
  const ordre = [[1, -11, -230], [2, 11, 230], [0, 0, 0]];
  const eventail = ordre.map(([i, rot, dx]) =>
    carte(petits[i], base + dx, Math.round(H * 0.42) + (rot ? 40 : 0), { rotation: rot, id: `cv${i}` })).join('\n');
  const couverture = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}">
    ${fond(L, H, accent, 'carrousel-' + entree.date, '50%', '62%')}
    ${enTete(H, m)}${compteur(1)}
    ${t(m, Math.round(H * 0.25), Math.round(H * 0.06), 'TOP 3 DES HAUSSES', 'font-weight="700" fill="#ffffff"')}
    ${t(m, Math.round(H * 0.31), Math.round(H * 0.027), sousTitre, `fill="${accent}"`)}
    ${eventail}
    ${t(L - m, Math.round(H * 0.925), Math.round(H * 0.026), 'Swipe →', 'text-anchor="end" font-weight="700" fill="#ffffff"')}
  </svg>`;
  await rendre(couverture, L, H, m, 'carrousel-1-couverture.png');

  for (const [i, c] of entree.podium.entries()) {
    const scan = await scanDataUri(c.image, Math.round(H * 0.52));
    const xC = Math.round((L - scan.largeur) / 2), yC = Math.round(H * 0.2);
    const yT = yC + scan.hauteur + Math.round(H * 0.075);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}">
      ${fond(L, H, accent, c.id, '50%', '40%')}
      ${enTete(H, m)}${compteur(i + 2)}
      ${pastille(m, Math.round(H * 0.125), H, VERT, `N°${i + 1} · +${c.variation} % vs moyenne 30 j`)}
      ${carte(scan, xC, yC, { id: `s${i}` })}
      ${t(m, yT, Math.round(H * 0.045), c.affichage, 'font-weight="700" fill="#ffffff"')}
      ${t(m, yT + Math.round(H * 0.038), Math.round(H * 0.022), `${c.set} · ${c.refLongue} · illus. ${c.illustrator}`, 'fill="#ffffff" fill-opacity="0.6"')}
      ${t(L - m, yT, Math.round(H * 0.05), euros(c.actuel), 'text-anchor="end" font-weight="700" fill="#ffffff"')}
      ${pied(L, H, m, source)}
    </svg>`;
    await rendre(svg, L, H, m, `carrousel-${i + 2}-${c.refCourte.toLowerCase().replace(/\s+/g, '-')}.png`);
  }
}

/* ── Boucle : compteur de cote + reflet holo ──────────────── */

const adoucir = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));

async function boucle(c) {
  const IPS = 25, DUREE = 5;
  const dossier = join(SORTIE, '.images');
  await rm(dossier, { recursive: true, force: true });
  await mkdir(join(dossier, 'x'), { recursive: true });
  await mkdir(join(dossier, 'ig'), { recursive: true });
  const scanX = await scanDataUri(c.image, Math.round(675 * 0.7));
  const scanIG = await scanDataUri(c.image, Math.round(1350 * 0.38));

  for (let f = 0; f < IPS * DUREE; f++) {
    const s = f / IPS;
    // 0,5 s figé sur la moyenne, 1,8 s de défilement, reflet de 2,4 à 3,6 s, pause.
    const progres = adoucir((s - 0.5) / 1.8);
    const reflet = s >= 2.4 && s <= 3.6 ? (s - 2.4) / 1.2 : null;
    const { x, ig } = await avantApres(c, scanX, scanIG, { progres, reflet });
    const n = String(f).padStart(4, '0');
    await sharp(x).toFile(join(dossier, 'x', `${n}.png`));
    await sharp(ig).toFile(join(dossier, 'ig', `${n}.png`));
  }

  const ff = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
  const mp4 = ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-crf', '20'];
  ff(['-framerate', String(IPS), '-i', join(dossier, 'ig', '%04d.png'), ...mp4, join(SORTIE, 'boucle-cote-reel.mp4')]);
  ff(['-framerate', String(IPS), '-i', join(dossier, 'x', '%04d.png'), '-vf', 'scale=1280:720:flags=lanczos', ...mp4,
    join(SORTIE, 'boucle-cote-x.mp4')]); // 675 est impair : libx264 exige une hauteur paire
  // GIF léger pour X : 800 px, 15 i/s, palette optimisée (vise moins de 5 Mo).
  ff(['-framerate', String(IPS), '-i', join(dossier, 'x', '%04d.png'), '-vf',
    'fps=15,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
    '-loop', '0', join(SORTIE, 'boucle-cote-x.gif')]);
  await rm(dossier, { recursive: true, force: true });
}

/* ── Programme ─────────────────────────────────────────────── */

const podiums = JSON.parse(await readFile(join(RACINE, 'data', 'cotes', 'podiums-hebdo.json'), 'utf8'));
const entree = podiums.find((p) => p.date === DATE_PODIUM && p.marche === 'int');
if (!entree) throw new Error(`Podium international du ${DATE_PODIUM} introuvable.`);
const premiere = entree.podium[0];
await mkdir(SORTIE, { recursive: true });

await avantApres(premiere,
  await scanDataUri(premiere.image, Math.round(675 * 0.7)),
  await scanDataUri(premiere.image, Math.round(1350 * 0.38)),
  { fichierX: 'avant-apres-x.png', fichierIG: 'avant-apres-instagram.png' });
console.log('✓ avant / après');
await carrousel(entree);
console.log('✓ carrousel');
if (!process.argv.includes('--sans-boucle')) {
  await boucle(premiere);
  console.log('✓ boucle');
}
