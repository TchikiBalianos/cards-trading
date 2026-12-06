/*
  Le générateur de bout en bout, lancé comme dans le workflow, sur un article réel du
  blog, dans un dossier temporaire (jamais public/). Le réseau est remplacé par un
  faux `fetch` préchargé : aucun appel ne sort.
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile, unlink } from 'node:fs/promises';
import { readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { promisify } from 'node:util';
import sharp from 'sharp';

const lancer = promisify(execFile);
const RACINE = fileURLToPath(new URL('../..', import.meta.url));
const SCRIPT = join(RACINE, 'scripts', 'vignettes-sociales.mjs');
const BLOG = join(RACINE, 'src', 'content', 'blog');
const SHARP = pathToFileURL(createRequire(import.meta.url).resolve('sharp')).href;

/* Un article publié quelconque : le test ne dépend pas d'un slug précis. */
const SLUG = readdirSync(BLOG)
  .find((f) => /\.mdx?$/.test(f) && !/^draft:\s*true/m.test(readFileSync(join(BLOG, f), 'utf8')) && !/^vignetteVersion:/m.test(readFileSync(join(BLOG, f), 'utf8')))
  .replace(/\.mdx?$/, '');
const FICHIERS = [`${SLUG}-og.png`, `${SLUG}.png`];

/* FAUX_RENDU_KO : l'encodage d'une image à palette échoue, comme si le rendu du fond IA
   tombait en panne après coup. */
const FAUX_RESEAU = `
import { appendFileSync, readFileSync } from 'node:fs';
import sharp from '${SHARP}';
if (process.env.FAUX_RENDU_KO) {
  const png = sharp.prototype.png;
  sharp.prototype.png = function (options) {
    if (options?.palette) throw new Error('palette indisponible');
    return png.call(this, options);
  };
}
globalThis.fetch = async (url) => {
  appendFileSync(process.env.FAUX_APPELS, 'appel\\n');
  if (process.env.FAUX_IMAGE) {
    const image = readFileSync(process.env.FAUX_IMAGE).toString('base64');
    return new Response(JSON.stringify({ success: true, result: { image } }), { status: 200 });
  }
  return new Response(JSON.stringify({ success: false, errors: [{ message: 'AiError: Internal server error' }] }), { status: 500 });
};
`;

async function banc(corps) {
  const dossier = await mkdtemp(join(tmpdir(), 'vignettes-'));
  try {
    const sortie = join(dossier, 'sortie');
    const journalAppels = join(dossier, 'appels.txt');
    const reseau = join(dossier, 'faux-reseau.mjs');
    await writeFile(reseau, FAUX_RESEAU);
    await writeFile(journalAppels, '');
    /* Un vert franc, qu'aucun motif ne produit. */
    const image = join(dossier, 'photo.png');
    await sharp({ create: { width: 1184, height: 880, channels: 3, background: '#00ff00' } })
      .composite([{ input: { create: { width: 200, height: 200, channels: 3, background: '#004000' } }, left: 0, top: 0 }])
      .png().toFile(image);

    const generer = async ({ secrets = true, photo = false, renduKo = false, args = [`--slug=${SLUG}`] } = {}) => {
      const env = { ...process.env, VIGNETTES_SORTIE: sortie, FAUX_APPELS: journalAppels };
      delete env.CLOUDFLARE_ACCOUNT_ID;
      delete env.CLOUDFLARE_API_TOKEN;
      delete env.CLOUDFLARE_MODELE;
      delete env.FAUX_IMAGE;
      delete env.FAUX_RENDU_KO;
      if (secrets) Object.assign(env, { CLOUDFLARE_ACCOUNT_ID: 'compte-secret-123', CLOUDFLARE_API_TOKEN: 'jeton-secret-456' });
      if (photo) env.FAUX_IMAGE = image;
      if (renduKo) env.FAUX_RENDU_KO = '1';
      const { stdout } = await lancer(process.execPath, ['--import', pathToFileURL(reseau).href, SCRIPT, ...args], { env });
      return stdout;
    };
    const appels = async () => (await readFile(journalAppels, 'utf8')).split('\n').filter(Boolean).length;
    /* Un point du bord droit, à mi-hauteur : les voiles y laissent voir le fond. */
    const couleur = async (fichier) => {
      const { data, info } = await sharp(join(sortie, fichier)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const i = (Math.round(info.height * 0.45) * info.width + info.width - 12) * 3;
      return { r: data[i], v: data[i + 1], b: data[i + 2] };
    };
    return await corps({ sortie, generer, appels, couleur });
  } finally {
    await rm(dossier, { recursive: true, force: true });
  }
}

test('nouvel article : une image IA, posée sous les deux formats', () => banc(async ({ sortie, generer, appels, couleur }) => {
  const journal = await generer({ photo: true });
  assert.equal(await appels(), 1);
  assert.deepEqual((await readdir(sortie)).sort(), FICHIERS);
  assert.equal(journal.match(/fond IA [a-z-]+/g)?.length, 2);
  assert.doesNotMatch(journal, /::warning::/);
  for (const fichier of FICHIERS) {
    const c = await couleur(fichier);
    assert.ok(c.v > 90 && c.v > c.r + 50 && c.v > c.b + 50, `${fichier} : ${JSON.stringify(c)}`);
    /* Palette : c'est elle qui ramène une photo de plus d'un mégaoctet à quelques centaines de ko. */
    assert.equal((await sharp(join(sortie, fichier)).metadata()).paletteBitDepth, 8, fichier);
  }
}));

test('le rendu du fond IA tombe en panne : les deux formats reviennent au motif, sans erreur', () => banc(async ({ sortie, generer, appels }) => {
  const journal = await generer({ photo: true, renduKo: true });
  assert.equal(await appels(), 1);
  assert.deepEqual((await readdir(sortie)).sort(), FICHIERS);
  assert.match(journal, /::warning::.*rendu avec le fond IA impossible \(palette indisponible\).*motif SVG/);
  assert.equal(journal.match(/ motif [a-z]+/g)?.length, 2);
  assert.doesNotMatch(journal, /✅ .* fond IA /);
  for (const fichier of FICHIERS) assert.equal((await sharp(join(sortie, fichier)).metadata()).paletteBitDepth, undefined, fichier);
}));

test('HTTP 500 : le passage réussit, sur le motif, avec un avertissement sans secret', () => banc(async ({ sortie, generer, appels }) => {
  const journal = await generer();
  assert.equal(await appels(), 1);
  assert.deepEqual((await readdir(sortie)).sort(), FICHIERS);
  assert.match(journal, /::warning::.*HTTP 500.*motif SVG/);
  assert.equal(journal.match(/ motif [a-z]+/g)?.length, 2);
  assert.doesNotMatch(journal, /secret-123|secret-456/);
}));

test('secret absent : motif, aucun appel, un avertissement', () => banc(async ({ sortie, generer, appels }) => {
  const journal = await generer({ secrets: false });
  assert.equal(await appels(), 0);
  assert.deepEqual((await readdir(sortie)).sort(), FICHIERS);
  assert.match(journal, /::warning::.*secret absent/);
}));

test('article déjà illustré : rien n\'est réécrit, et un format manquant revient au motif', () => banc(async ({ sortie, generer, appels }) => {
  await generer({ photo: true });
  const carre = await readFile(join(sortie, `${SLUG}.png`));

  assert.match(await generer({ photo: true }), /Rien à générer/);
  assert.equal(await appels(), 1);

  await unlink(join(sortie, `${SLUG}-og.png`));
  const journal = await generer({ photo: true });
  assert.equal(await appels(), 1);
  assert.match(journal, / motif [a-z]+/);
  assert.ok(carre.equals(await readFile(join(sortie, `${SLUG}.png`))));
}));

test('--force sur un article déjà illustré n\'appelle pas l\'IA', () => banc(async ({ generer, appels }) => {
  await generer({ photo: true });
  await generer({ photo: true, args: [`--slug=${SLUG}`, '--force'] });
  assert.equal(await appels(), 1);
}));

test('un slug inconnu est refusé sans rien générer', () => banc(async ({ generer, appels }) => {
  await assert.rejects(generer({ args: ['--slug=article-qui-nexiste-pas'] }), (e) => /::error::.*inconnu/i.test(e.stdout));
  assert.equal(await appels(), 0);
}));
