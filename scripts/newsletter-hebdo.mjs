/**
 * Compose le digest hebdomadaire et crée un Resend Broadcast.
 *
 * Deux modes (NEWSLETTER_ENVOI) :
 *   - `programme` (le cron du samedi) : le broadcast est PROGRAMMÉ pour
 *     dimanche 10 h, heure de Paris, et reste annulable jusque-là depuis le
 *     dashboard Resend (« Cancel » le ramène en brouillon). Décision de
 *     Julian du 17 décembre 2026 : depuis octobre, 6 brouillons sur 10
 *     avaient été remplacés sans jamais partir. Un email délivré ne se
 *     rattrape pas : la notification sur contact@ arrive à la création,
 *     au moins 4 h avant l'envoi.
 *   - `brouillon` (défaut d'un lancement manuel) : brouillon inerte,
 *     Julian clique « Send » lui-même.
 *
 * Contenu : les articles mis en ligne depuis le dernier digest envoyé
 * (entre 7 et 21 jours, voir scripts/lib/newsletter.mjs ; frontmatter,
 * aucune rédaction supplémentaire) + le podium de prix le plus récent
 * archivé par cote-hebdo (déjà passé par ses garde-fous à ce stade, dont un
 * contrôle d'ordre de grandeur contre TCGplayer, voir scripts/cote-hebdo.mjs).
 * L'email ne dit pas « recoupé » : il donne la date du relevé et ce que le
 * pourcentage mesure. L'un des deux peut manquer sans faire échouer
 * le script — seule l'absence des DEUX annule la création du brouillon.
 *
 * Le SDK `resend` installé (3.5.0) ne sait pas créer de broadcasts —
 * vérifié le 26 août 2026, aucune trace de l'API dans le paquet. Plutôt
 * que de mettre à niveau une dépendance partagée avec la chaîne
 * d'inscription (api/submit-form.js, api/keep-alive.js), ce script parle
 * directement à l'API REST de Resend pour tout ce qui touche aux
 * broadcasts — même principe que le GraphQL fait main pour Buffer dans
 * annonce-buffer.mjs. Le SDK reste utilisé pour le seul email de
 * notification, un envoi transactionnel classique.
 *
 *   node scripts/newsletter-hebdo.mjs            # crée le brouillon
 *   node scripts/newsletter-hebdo.mjs --dry-run  # affiche sans rien créer
 *   NEWSLETTER_DEPUIS=2026-12-05 node ...        # fenêtre imposée (rattrapage)
 *
 * Variables requises : RESEND_API_KEY. Optionnelle : RESEND_SEGMENT_ID
 * (sinon résolu à l'exécution, comme dans api/submit-form.js).
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Resend } from 'resend';
import {
  debutFenetre, dernierDigestEnvoye, dansLaFenetre, dateEffective, podiumRecent, dimancheDixHeuresParis,
} from './lib/newsletter.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOSSIER_BLOG = join(RACINE, 'src', 'content', 'blog');
const FICHIERS_PODIUMS = [
  join(RACINE, 'data', 'cotes', 'podiums-hebdo.json'),
  /* One Piece, archivé à part depuis le 17 décembre 2026 (publie-cote.mjs). */
  join(RACINE, 'data', 'cotes', 'podiums-one-piece.json'),
];
const SITE = 'https://cards-trading.com';
const API_RESEND = 'https://api.resend.com';

const SEC = process.argv.includes('--dry-run');
const PROGRAMME = process.env.NEWSLETTER_ENVOI === 'programme';

const CATEGORY_LABELS = {
  pokemon: 'Pokemon', magic: 'Magic', 'one-piece': 'One Piece',
  yugioh: 'Yu-Gi-Oh!', lorcana: 'Lorcana', 'dragon-ball': 'Dragon Ball',
  'star-wars': 'Star Wars', guide: 'Guide', actualite: 'Actualite',
  strategie: 'Strategie',
};

function echapper(t) {
  return String(t ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* ── 1. Articles de la semaine ─────────────────────────── */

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
  Date de mise en ligne d'un article : premier commit où le fichier n'est
  plus `draft: true`. Un article fusionné ou sorti de brouillon après sa
  `pubDate` serait sinon sauté par le digest (décembre 2026, voir
  scripts/lib/newsletter.mjs). Clone superficiel ou git absent : null,
  on retombe sur `pubDate` (le workflow fait un checkout complet).
*/
let historiqueGit = null;
function gitDisponible() {
  if (historiqueGit !== null) return historiqueGit;
  try {
    const superficiel = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: RACINE, encoding: 'utf8' }).trim();
    historiqueGit = superficiel === 'false';
    if (!historiqueGit) console.log('::warning::Clone git superficiel : dates de mise en ligne inconnues, repli sur pubDate.');
  } catch {
    historiqueGit = false;
  }
  return historiqueGit;
}

function dateMiseEnLigne(fichier) {
  if (!gitDisponible()) return null;
  const chemin = `src/content/blog/${fichier}`;
  try {
    const commits = execFileSync('git', ['log', '--reverse', '--format=%H %cI', '--', chemin], { cwd: RACINE, encoding: 'utf8' })
      .trim().split('\n').filter(Boolean);
    for (const ligne of commits) {
      const [hash, date] = ligne.split(' ');
      let contenu;
      try {
        contenu = execFileSync('git', ['show', `${hash}:${chemin}`], { cwd: RACINE, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
      } catch {
        continue;
      }
      const fm = contenu.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || '';
      if (!/^draft:\s*["']?true["']?\s*$/m.test(fm)) return new Date(date).getTime();
    }
  } catch {
    /* git indisponible : repli sur pubDate. */
  }
  return null;
}

function articlesDeLaSemaine(debut) {
  const maintenant = Date.now();
  return readdirSync(DOSSIER_BLOG)
    .filter((f) => /\.mdx?$/.test(f))
    .map((f) => ({ slug: f.replace(/\.mdx?$/, ''), fichier: f, fm: lireFrontmatter(join(DOSSIER_BLOG, f)) }))
    .filter((a) => a.fm && a.fm.draft !== 'true' && a.fm.title)
    /* Filtre grossier avant git : rien de plus vieux que 6 mois. */
    .filter((a) => maintenant - new Date(a.fm.pubDate).getTime() <= 180 * 86400000)
    .map((a) => ({ ...a, miseEnLigne: dateMiseEnLigne(a.fichier) }))
    .filter((a) => dansLaFenetre({ pubDate: a.fm.pubDate, miseEnLigne: a.miseEnLigne }, debut, maintenant))
    .sort((a, b) => dateEffective(a.fm.pubDate, a.miseEnLigne) - dateEffective(b.fm.pubDate, b.miseEnLigne));
}

/* ── 2. Podium de la semaine ───────────────────────────── */

function podiumDeLaSemaine() {
  const historiques = FICHIERS_PODIUMS.filter(existsSync).map((f) => {
    try {
      return JSON.parse(readFileSync(f, 'utf8'));
    } catch {
      return null;
    }
  });
  return podiumRecent(historiques);
}

const euros = (n) => n.toFixed(2).replace('.', ',') + ' €';
/* « dimanche 20 décembre à 10 h » */
const horaireParis = (t) =>
  new Date(t).toLocaleString('fr-FR', {
    timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
  }).replace(/(\d{2}):(\d{2})$/, (_, h, m) => `${+h} h${m === '00' ? '' : ` ${m}`}`);

/* Toujours la plage complète (« du X au Y »), jamais la seule date de
   début isolée : un objet d'email affichant juste « semaine du 19 août »
   un 26 août se lit comme si le message datait du 19, alors qu'il couvre
   la semaine ENTIÈRE jusqu'à aujourd'hui. Calculée une seule fois et
   partagée entre l'objet et le corps pour qu'ils ne puissent pas
   diverger. */
let DEBUT_FENETRE = debutFenetre(null);
function periodeSemaine() {
  const debut = new Date(DEBUT_FENETRE);
  const fin = new Date();
  return `${debut.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} au ${fin.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
}

/* ── 3. Composition HTML ───────────────────────────────
   Table-based, styles inline : contrainte de compatibilité email
   (Outlook notamment), pas de <style> ni de mise en page en <div>. */

function ligneArticle(a) {
  const cat = CATEGORY_LABELS[a.fm.category] || a.fm.category;
  const image = `${SITE}/assets/social/${a.slug}-og.png`;
  const lien = `${SITE}/blog/${a.slug}/`;
  return `
        <tr>
          <td style="padding:16px 28px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#171d2b; border-radius:10px;" bgcolor="#171d2b">
              <tr>
                <td>
                  <a href="${lien}" style="text-decoration:none;">
                    <img src="${image}" width="544" height="285" alt="${echapper(a.fm.title)}" border="0" style="display:block; width:100%; height:auto; border-radius:10px 10px 0 0;">
                  </a>
                </td>
              </tr>
              <tr>
                <td style="padding:18px 20px 20px;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                    <tr><td style="font-family:Arial,Helvetica,sans-serif; font-size:11px; font-weight:bold; letter-spacing:0.06em; text-transform:uppercase; color:#2997ff; padding-bottom:6px;">${echapper(cat)}</td></tr>
                    <tr><td style="font-family:Arial,Helvetica,sans-serif; font-size:17px; line-height:1.35; font-weight:bold; color:#ffffff; padding-bottom:8px;">${echapper(a.fm.title)}</td></tr>
                    <tr><td style="font-family:Arial,Helvetica,sans-serif; font-size:14px; line-height:1.55; color:#a9b4c7; padding-bottom:14px;">${echapper(a.fm.description)}</td></tr>
                    <tr><td><a href="${lien}" style="font-family:Arial,Helvetica,sans-serif; font-size:13px; font-weight:bold; color:#2997ff; text-decoration:none;">Lire l'article &rarr;</a></td></tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>`;
}

/*
  Situe la carte : extension puis référence d’impression complète.

  La newsletter lit le MÊME archive que le post du jeudi
  (data/cotes/podiums-hebdo.json). Sans ce rappel, l’email du samedi
  annoncerait « Héros Transcendants » quand le post du jeudi annonce
  « Héros Transcendants · ASC 286/217 », pour la même carte.

  `refLongue` est absent des podiums archivés avant le 19 septembre 2026 :
  on retombe alors sur la seule extension, comme avant.
*/
function situeCarte(c) {
  /* `setAffiche` (« édition japonaise ») remplace le nom japonais de
     l'extension depuis le 25 octobre 2026, comme dans le post du jeudi. */
  const extension = c.setAffiche ? c.setAffiche[0].toUpperCase() + c.setAffiche.slice(1) : c.set;
  return [extension, c.refLongue].filter(Boolean).join(' · ');
}

function ligneCarte(c) {
  return `
              <tr>
                <td style="padding:16px 20px; border-bottom:1px solid #232a3a;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td style="font-family:Arial,Helvetica,sans-serif; font-size:14px; color:#e6ebf5;">
                        <strong>${echapper(c.affichage || c.nomFr || c.nom)}</strong><br>
                        <span style="font-size:12px; color:#7c879c;">${echapper(situeCarte(c))}</span>
                      </td>
                      <td align="right" style="font-family:Arial,Helvetica,sans-serif; font-size:15px; font-weight:bold; color:#3ddc84; white-space:nowrap;">+${c.variation} %</td>
                    </tr>
                  </table>
                </td>
              </tr>`;
}

function sectionPrix(podiumEntry) {
  if (!podiumEntry || !podiumEntry.podium?.length) return '';
  const titreMarche =
    podiumEntry.marche === 'op' ? 'One Piece Card Game'
      : podiumEntry.marche === 'jp' ? 'Pokémon, cartes japonaises' : 'Pokémon, cartes françaises';
  return `
        <tr>
          <td style="padding:32px 28px 4px; font-family:Arial,Helvetica,sans-serif; font-size:13px; font-weight:bold; letter-spacing:0.08em; text-transform:uppercase; color:#6b93c4;">
            Les hausses de la semaine (${echapper(titreMarche)})
          </td>
        </tr>
        <tr>
          <td style="padding:14px 28px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#171d2b; border-radius:10px;" bgcolor="#171d2b">
              ${podiumEntry.podium.map(ligneCarte).join('')}
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:10px 28px 0; font-family:Arial,Helvetica,sans-serif; font-size:11px; line-height:1.5; color:#5c6a82;">
            ${echapper(mentionPrix(podiumEntry))} Informatif, ne constitue pas un conseil d'achat.
          </td>
        </tr>`;
}

/*
  Ce que le pourcentage mesure, daté. Ne plus écrire « recoupées contre
  TCGplayer » : le contrôle de TCGplayer n'écarte que les ordres de grandeur
  absurdes (rapport de 3 au plus), il ne confirme pas le prix. Le 5 octobre
  2026, le Méga-Dracaufeu Y-ex était à 539 € sur Cardmarket et à environ
  293 € sur TCGplayer : « recoupé » laissait croire à une concordance.
*/
function dateLongue(iso) {
  const [a, m, j] = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j))
    .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' })
    .replace(/^1 /, '1er ');
}

function mentionPrix(podiumEntry) {
  /* One Piece : historique de 13 jours (optcgapi), converti en euros à la
     source, même mention que le post du jeudi (publie-cote.mjs). */
  if (podiumEntry.marche === 'op') {
    return `Évolution de la cote sur 13 jours, relevée le ${dateLongue(podiumEntry.date)} et convertie en euros.`;
  }
  return `Écart entre la cote Cardmarket relevée le ${dateLongue(podiumEntry.date)} et la moyenne des ventes sur 30 jours affichée par Cardmarket.`;
}

function composerHtml(articles, podiumEntry) {
  const periode = periodeSemaine();

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>Cards Trading, le récap de la semaine</title>
</head>
<body style="margin:0; padding:0; background-color:#0a0e17;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#0a0e17;">
<tr>
<td align="center" style="padding:32px 16px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px; width:100%; background-color:#12161f; border-radius:12px; overflow:hidden;">
  <tr>
    <td align="center" style="background-color:#0e1420; padding:28px 24px 24px;" bgcolor="#0e1420">
      <img src="${SITE}/assets/img/logo.png" width="160" height="40" alt="Cards Trading" border="0" style="display:block; width:160px; height:40px;">
    </td>
  </tr>
  <tr>
    <td align="center" style="background-color:#1a6dc4; background-image:linear-gradient(135deg,#2997ff,#1a6dc4); padding:32px 24px;" bgcolor="#1a6dc4">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
        <tr><td align="center" style="font-family:Arial,Helvetica,sans-serif; font-size:22px; line-height:1.3; font-weight:bold; color:#ffffff;">Le récap de la semaine</td></tr>
        <tr><td align="center" style="font-family:Arial,Helvetica,sans-serif; font-size:14px; line-height:1.5; color:#e6f1ff; padding-top:8px;">Du ${echapper(periode)}</td></tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="padding:28px 28px 4px; font-family:Arial,Helvetica,sans-serif; font-size:15px; line-height:1.6; color:#cfd6e4;">
      Salut,<br><br>
      Voici ce qui s'est passé cette semaine sur Cards Trading.
    </td>
  </tr>
  ${articles.length ? `
  <tr>
    <td style="padding:24px 28px 4px; font-family:Arial,Helvetica,sans-serif; font-size:13px; font-weight:bold; letter-spacing:0.08em; text-transform:uppercase; color:#6b93c4;">
      Les articles de la semaine
    </td>
  </tr>` : ''}
  ${articles.map(ligneArticle).join('')}
  ${sectionPrix(podiumEntry)}
  <tr>
    <td align="center" style="padding:32px 28px 8px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td align="center" style="background-color:#2997ff; border-radius:8px;" bgcolor="#2997ff">
            <a href="${SITE}/" style="display:inline-block; padding:13px 32px; font-family:Arial,Helvetica,sans-serif; font-size:14px; font-weight:bold; color:#ffffff; text-decoration:none;">Voir le site</a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  <!--
    Le motif de réception dit « newsletter », JAMAIS « liste d'attente ».

    Les deux consentements sont distincts et stockés séparément :
    beta_submissions (Supabase) retient tous les inscrits à la bêta,
    le segment Resend ne reçoit un contact QUE si la case newsletter a
    été cochée (voir api/submit-form.js). Un destinataire de cet email
    a donc toujours consenti à la newsletter : annoncer la liste
    d'attente à la place décrivait mal la base légale de l'envoi.

    Corrigé le 27 août 2026, après le premier envoi réel.
  -->
  <tr>
    <td style="padding:28px 28px 24px; border-top:1px solid #1c2333; font-family:Arial,Helvetica,sans-serif; font-size:11px; line-height:1.6; color:#5c6a82; text-align:center;">
      Vous recevez cet email parce que vous vous êtes inscrit à la newsletter Cards Trading.<br>
      Cards Trading, édité par Thugz Labs.<br>
      <a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="color:#7c879c; text-decoration:underline;">Se désinscrire</a>
    </td>
  </tr>
</table>
</td>
</tr>
</table>
</body>
</html>`;
}

function composerTexte(articles, podiumEntry) {
  const lignes = ['Le récap Cards Trading de la semaine', ''];
  if (articles.length) {
    lignes.push('Articles :');
    for (const a of articles) lignes.push(`- ${a.fm.title} : ${SITE}/blog/${a.slug}/`);
    lignes.push('');
  }
  if (podiumEntry?.podium?.length) {
    lignes.push('Hausses de la semaine :');
    for (const c of podiumEntry.podium) {
      lignes.push(`- ${c.affichage || c.nomFr || c.nom} (${situeCarte(c)}) : +${c.variation} %`);
    }
    lignes.push('');
    lignes.push(mentionPrix(podiumEntry));
    lignes.push('');
  }
  lignes.push(`Voir le site : ${SITE}/`);
  lignes.push('');
  lignes.push('Vous recevez cet email parce que vous vous êtes inscrit à la newsletter Cards Trading.');
  lignes.push('Se désinscrire : {{{RESEND_UNSUBSCRIBE_URL}}}');
  return lignes.join('\n');
}

/* ── 4. Résolution du segment Resend ────────────────────
   Même principe que listeDiffusion() dans api/submit-form.js : un
   identifiant codé en dur casserait silencieusement si le segment était
   recréé. « Segments » est le nom actuel de ce qui s'appelait
   « Audiences » côté API — même objet que celui utilisé par le
   formulaire d'inscription. */
async function segmentDiffusion() {
  if (process.env.RESEND_SEGMENT_ID) return process.env.RESEND_SEGMENT_ID;

  const r = await fetch(`${API_RESEND}/segments`, {
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(`segments introuvables : HTTP ${r.status} — ${JSON.stringify(j)}`);

  const segments = j.data || [];
  if (segments.length === 0) throw new Error('aucun segment sur ce compte Resend');

  const choisi = segments.find((s) => s.name === 'General') || segments[0];
  console.log('Segment résolu :', choisi.name, choisi.id);
  return choisi.id;
}

/* ── 5. Garde-fou : remplacer un brouillon précédent ────
   Sans ça, un brouillon jamais envoyé (oublié, ou périmé comme celui du
   26 août qui portait encore l'ancien objet tronqué) reste indéfiniment
   dans Resend et un nouveau vient s'y ajouter chaque semaine — plusieurs
   versions qui se contredisent, sans savoir laquelle est la bonne.

   Filtré sur le PRÉFIXE DE NOM exact posé par ce script : on ne touche
   jamais un broadcast que Julian aurait créé ou nommé lui-même à la
   main. Et uniquement les brouillons non envoyés — Resend refuse de
   toute façon de supprimer un broadcast déjà parti. */
const PREFIXE_NOM = 'Digest hebdo — ';

async function listeBroadcasts() {
  const r = await fetch(`${API_RESEND}/broadcasts?limit=50`, {
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(`liste des broadcasts introuvable : HTTP ${r.status} — ${JSON.stringify(j)}`);
  return j.data || [];
}

/* Brouillons ET digests programmés pas encore partis : sans ça, un
   rattrapage manuel en mode programmé suivi du cron du samedi enverrait
   deux digests le même dimanche. */
async function brouillonsPrecedents() {
  return (await listeBroadcasts()).filter(
    (b) => ['draft', 'scheduled'].includes(b.status) && b.name?.startsWith(PREFIXE_NOM),
  );
}

/* Un broadcast programmé revient en brouillon (et peut alors être
   supprimé) : POST /broadcasts/{id}/cancel. */
async function annulerProgramme(id) {
  const r = await fetch(`${API_RESEND}/broadcasts/${id}/cancel`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
  });
  if (!r.ok) throw new Error(`annulation du digest programmé ${id} échouée : HTTP ${r.status}`);
}

async function programmerEnvoi(id, quand) {
  const r = await fetch(`${API_RESEND}/broadcasts/${id}/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ scheduled_at: new Date(quand).toISOString() }),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`programmation échouée : HTTP ${r.status} — ${JSON.stringify(j)}`);
}

async function supprimerBrouillon(id) {
  const r = await fetch(`${API_RESEND}/broadcasts/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
  });
  if (!r.ok) throw new Error(`suppression du brouillon ${id} échouée : HTTP ${r.status}`);
}

/* ── 6. Création du brouillon (jamais d'envoi) ─────────── */

async function creerBrouillon({ segmentId, sujet, html, texte, previewText }) {
  const r = await fetch(`${API_RESEND}/broadcasts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: `${PREFIXE_NOM}${new Date().toISOString().slice(0, 10)}`,
      segment_id: segmentId,
      from: 'Cards Trading <contact@cards-trading.com>',
      subject: sujet,
      html,
      text: texte,
      preview_text: previewText,
      /* Jamais `send: true` ici : la programmation est une étape à part
         (programmerEnvoi), faite seulement en mode `programme`. */
    }),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.id) {
    throw new Error(`création du brouillon échouée : HTTP ${r.status} — ${JSON.stringify(j)}`);
  }
  return j.id;
}

/* ── Exécution ─────────────────────────────────────────── */

/* Début de la fenêtre : création du dernier digest envoyé (bornée entre
   7 et 21 jours). Sans clé (dry-run local) : 7 jours. */
if (process.env.NEWSLETTER_DEPUIS) {
  /* Rattrapage manuel (workflow_dispatch, champ « depuis ») : date de
     début imposée, sans borne, pour reprendre après une panne. */
  DEBUT_FENETRE = Date.parse(process.env.NEWSLETTER_DEPUIS);
  if (!Number.isFinite(DEBUT_FENETRE)) {
    console.error(`::error::NEWSLETTER_DEPUIS illisible : ${process.env.NEWSLETTER_DEPUIS}`);
    process.exit(1);
  }
  console.log(`Fenêtre imposée depuis le ${new Date(DEBUT_FENETRE).toISOString()}.`);
} else if (process.env.RESEND_API_KEY) {
  const dernier = dernierDigestEnvoye(await listeBroadcasts(), PREFIXE_NOM);
  DEBUT_FENETRE = debutFenetre(dernier);
  console.log(`Dernier digest envoyé : ${dernier ? new Date(dernier).toISOString() : 'inconnu'}. Fenêtre depuis le ${new Date(DEBUT_FENETRE).toISOString()}.`);
}

const articles = articlesDeLaSemaine(DEBUT_FENETRE);
const podiumEntry = podiumDeLaSemaine();

/*
  Une carte sans référence d'impression (code d'extension et numéro)
  s'afficherait avec sa seule extension, sans que rien ne le signale. C'est
  ce qui est arrivé au digest du 19 septembre 2026 : son podium avait été
  archivé avant l'ajout des références, et l'email annonçait « Héros
  Transcendants » pour une carte que le post du jeudi identifiait par
  « ASC 294/217 ». On le dit à voix haute, dans le journal du workflow et
  dans la notification, plutôt que de laisser le brouillon partir tel quel.
*/
const sansReference = (podiumEntry?.podium || []).filter((c) => !c.refLongue);
if (sansReference.length) {
  console.log(
    `::warning::${sansReference.length} carte(s) du podium du ${podiumEntry.date} sans référence d'impression : ` +
      `${sansReference.map((c) => c.id).join(', ')}. L'email n'affichera que leur extension.`,
  );
}

if (articles.length === 0 && !podiumEntry) {
  console.log('::warning::Rien à digérer cette semaine (aucun article mis en ligne depuis le dernier digest, aucun podium de moins de 7 jours). Aucun brouillon créé.');
  process.exit(0);
}

console.log(`${articles.length} article(s) de la semaine, podium ${podiumEntry ? `présent (${podiumEntry.podium.length} carte(s), marché ${podiumEntry.marche})` : 'absent'}.`);

const sujet = `Le récap Cards Trading : du ${periodeSemaine()}`;
const previewText = articles[0]?.fm.title || 'Les nouveautés de la semaine sur Cards Trading';
const html = composerHtml(articles, podiumEntry);
const texte = composerTexte(articles, podiumEntry);

if (SEC) {
  console.log('\n--- Sujet ---\n' + sujet);
  console.log('\n--- Texte ---\n' + texte);
  if (process.env.DUMP_HTML) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(process.env.DUMP_HTML, html);
    console.log(`\n[dry-run] HTML écrit dans ${process.env.DUMP_HTML}`);
  }
  console.log('\n[dry-run] aucun brouillon créé.');
  process.exit(0);
}

if (!process.env.RESEND_API_KEY) {
  console.error('::error::RESEND_API_KEY absente.');
  process.exit(1);
}

const resend = new Resend(process.env.RESEND_API_KEY);
const segmentId = await segmentDiffusion();

const anciens = await brouillonsPrecedents();
for (const b of anciens) {
  if (b.status === 'scheduled') await annulerProgramme(b.id);
  await supprimerBrouillon(b.id);
  console.log(`Brouillon précédent remplacé : ${b.name} (${b.id})`);
}

const broadcastId = await creerBrouillon({ segmentId, sujet, html, texte, previewText });
const urlBrouillon = `https://resend.com/broadcasts/${broadcastId}`;
console.log(`✅ Brouillon créé : ${urlBrouillon}`);

/* Programmation : si elle échoue, le brouillon reste et la notification
   le dit, plutôt qu'un run rouge sans rien. */
let envoiPrevu = null;
let erreurProgrammation = null;
if (PROGRAMME) {
  const quand = dimancheDixHeuresParis();
  try {
    await programmerEnvoi(broadcastId, quand);
    envoiPrevu = quand;
    console.log(`📅 Envoi programmé le ${new Date(quand).toISOString()} (${horaireParis(quand)}, heure de Paris).`);
  } catch (e) {
    erreurProgrammation = e.message;
    console.log(`::warning::${e.message}. Le digest reste en brouillon.`);
  }
}

/*
  Notification à contact@cards-trading.com plutôt qu'une adresse
  personnelle codée en dur : c'est déjà la boîte qui reçoit toutes les
  alertes admin du projet (nouvelles inscriptions, pannes keep-alive),
  et le dépôt est public.
*/
try {
  const { error } = await resend.emails.send({
    from: 'Cards Trading <contact@cards-trading.com>',
    to: ['contact@cards-trading.com'],
    subject: envoiPrevu
      ? `📅 Digest programmé ${horaireParis(envoiPrevu)} : ${articles.length} article(s)${podiumEntry ? ', tendances incluses' : ''}`
      : `📬 Digest hebdo prêt à relire : ${articles.length} article(s)${podiumEntry ? ', tendances incluses' : ''}`,
    html: `
<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px">
  <h2 style="color:#2997ff;margin:0 0 16px">${envoiPrevu ? '📅 Le digest de la semaine est programmé' : '📬 Le digest de la semaine est prêt'}</h2>
  <p style="font-size:15px;line-height:1.6;color:#333">
    ${articles.length} article(s)${podiumEntry ? ` et les tendances de prix du ${podiumEntry.date}` : ', sans tendances de prix cette semaine'}.
    ${envoiPrevu
      ? `Il partira automatiquement ${echapper(horaireParis(envoiPrevu))} (heure de Paris). Pour l'arrêter, ouvrez-le et cliquez sur « Cancel » : il revient en brouillon.`
      : "Rien n'est envoyé tant que vous ne cliquez pas sur « Send » dans le dashboard."}
    ${erreurProgrammation ? `<br><strong style="color:#b45309">⚠️ La programmation a échoué (${echapper(erreurProgrammation)}) : il est resté en brouillon.</strong>` : ''}
  </p>
  ${sansReference.length ? `<p style="font-size:13px;line-height:1.5;color:#b45309">
    ⚠️ ${sansReference.length} carte(s) du podium sans code d'extension ni numéro (${sansReference.map((c) => echapper(c.id)).join(', ')}) : l'email n'affiche que leur extension.
  </p>` : ''}
  ${anciens.length ? `<p style="font-size:13px;line-height:1.5;color:#888">
    ${anciens.length} digest(s) précédent(s) jamais envoyé(s) ont été remplacés par celui-ci.
  </p>` : ''}
  <p style="margin:24px 0">
    <a href="${urlBrouillon}" style="background:#2997ff;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:bold">${envoiPrevu ? 'Relire ou annuler' : 'Relire le brouillon'}</a>
  </p>
</div>`,
  });
  if (error) console.error('Notification non envoyée :', JSON.stringify(error));
  else console.log('Notification envoyée à contact@cards-trading.com.');
} catch (e) {
  /* Le brouillon existe déjà et c'est l'essentiel : une notification en
     échec ne doit pas faire échouer tout le run. */
  console.error('Notification non envoyée :', e.message);
}
