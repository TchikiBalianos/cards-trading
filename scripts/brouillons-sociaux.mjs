/**
 * Envoie dans Buffer les posts éditoriaux d'une semaine : PROGRAMMÉS quand c'est
 * permis, sinon en BROUILLONS DATÉS.
 *
 * Entrée : `data/social/<lundi>.json` (format décrit dans lib/brouillons.mjs),
 * écrit chaque samedi par la tâche planifiée cloud, ou à la main.
 *
 * Circuit (plan de com validé par Julian le 18/12/2026, qui remplace celui du
 * 28/09/2026 où tout partait en brouillon) : un post relu « ok » par la relecture
 * automatique part programmé à son heure, tant que la file du canal reste sous
 * FILE_CIBLE et que l'interrupteur `data/social/pause` est absent. Les autres
 * restent en brouillon daté, avec la raison dans l'email : Julian clique
 * « Schedule Post » s'il est d'accord. Un brouillon ne part JAMAIS tout seul :
 * le contrôle (semaine-sociale.mjs --controle) prévient quand l'un d'eux approche.
 *
 *   node scripts/brouillons-sociaux.mjs --valider                 # règles seules, aucun réseau
 *   node scripts/brouillons-sociaux.mjs --phase=visuels           # génère les images manquantes
 *   node scripts/brouillons-sociaux.mjs --phase=attendre          # attend que Vercel les serve
 *   node scripts/brouillons-sociaux.mjs --phase=brouillons        # programme ou crée les brouillons + email
 *   node scripts/brouillons-sociaux.mjs --phase=brouillons --dry-run
 *
 * Options : --fichier=data/social/AAAA-MM-JJ.json (sinon tous), --force (visuels)
 * Variables : BUFFER_API_KEY, RESEND_API_KEY
 */

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contexte, listerPosts, creerPost } from './lib/buffer.mjs';
import {
  valider, construireEnvoi, fichierVisuel, urlVisuel, texteX, texteInstagram, modeEnvoi,
} from './lib/brouillons.mjs';
import {
  CRENEAUX, PILIERS, heureParisVersIso, jourParis, ajouterJours, repartition, FILE_CIBLE,
} from './lib/semaine-sociale.mjs';
import { envoyerEmail, echapperHtml, gabarit } from './lib/email.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOSSIER_DONNEES = join(RACINE, 'data', 'social');
const DOSSIER_IMAGES = join(RACINE, 'public', 'assets', 'social');
/* Facebook depuis le 23/10/2026 : même légende et même visuel qu'Instagram. */
const RESEAUX = ['twitter', 'instagram', 'facebook'];
const FORMATS_VISUELS = ['twitter', 'instagram'];

const args = process.argv.slice(2);
const option = (nom) => (args.find((a) => a.startsWith(`--${nom}=`)) || '').split('=').slice(1).join('=');
const drapeau = (nom) => args.includes(`--${nom}`);
const PHASE = option('phase');
const SEC = drapeau('dry-run');
/* --refaire=<id> : recrée en BROUILLON un post déjà envoyé à Buffer, le jour même
   compris (visuel changé : monter `visuel.version` avant). L'ancien post reste dans
   Buffer : le supprimer, puis programmer le nouveau, sinon le post part deux fois. */
const REFAIRE = option('refaire');

const maintenant = new Date().toISOString();
/* Interrupteur du plan de com : ce fichier présent, plus rien n'est programmé. */
const PAUSE = existsSync(join(DOSSIER_DONNEES, 'pause'));

function fichiers() {
  const un = option('fichier');
  if (un) return [resolve(un)];
  if (!existsSync(DOSSIER_DONNEES)) return [];
  return readdirSync(DOSSIER_DONNEES).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map((f) => join(DOSSIER_DONNEES, f));
}

function lire(chemin) {
  return { chemin, donnees: JSON.parse(readFileSync(chemin, 'utf8')) };
}

const enregistrer = ({ chemin, donnees }) => writeFileSync(chemin, JSON.stringify(donnees, null, 2) + '\n');

/* Un post est « à traiter » tant qu'un réseau n'a pas son brouillon ET que son
   jour n'est pas passé. Un fichier déjà traité ne fait donc rien de plus. */
function aTraiter(post) {
  if (REFAIRE) return post.id === REFAIRE;
  const demain = ajouterJours(jourParis(maintenant), 1);
  return post.jour >= demain && RESEAUX.some((r) => !(post.buffer && post.buffer[r]));
}

function heureDe(post, reseau) {
  const cle = reseau === 'facebook' ? 'instagram' : reseau;
  return heureParisVersIso(post.jour, (post[cle] && post[cle].heure) || CRENEAUX[cle]);
}

/* ── Validation ────────────────────────────────────────────── */

function validerTout(lots) {
  let erreurs = 0;
  for (const { chemin, donnees } of lots) {
    const r = valider(donnees, { maintenant });
    const nom = chemin.split(/[\\/]/).pop();
    if (r.erreurs.length) {
      erreurs += r.erreurs.length;
      for (const e of r.erreurs) console.error(`::error file=data/social/${nom}::${e}`);
    } else {
      const rep = repartition(donnees.posts);
      console.log(`✅ ${nom} : ${donnees.posts.length} post(s), répartition ${JSON.stringify(rep)}`);
    }
  }
  return erreurs;
}

/* ── Exécution ─────────────────────────────────────────────── */

/* Une semaine entièrement passée n'a plus rien à préparer : la valider ferait
   échouer chaque passage suivant sur un vieux fichier. --fichier force le choix. */
const actif = ({ donnees }) => option('fichier')
  || !/^\d{4}-\d{2}-\d{2}$/.test((donnees && donnees.semaine) || '')   /* laissé à la validation, qui le signale */
  || ajouterJours(donnees.semaine, 6) >= jourParis(maintenant);
const lots = fichiers().map(lire).filter(actif);
if (lots.length === 0) {
  console.log('Aucun fichier data/social/*.json, rien à faire.');
  process.exit(0);
}

if (drapeau('valider') || !PHASE) {
  process.exit(validerTout(lots) ? 1 : 0);
}

/* Toute phase qui écrit ou qui envoie commence par refuser un fichier fautif. */
if (validerTout(lots)) process.exit(1);

const travail = lots.flatMap((lot) => lot.donnees.posts.filter(aTraiter).map((post) => ({ lot, post })));
if (travail.length === 0) {
  console.log('Rien à traiter : chaque post a déjà ses brouillons ou son jour est passé.');
  process.exit(0);
}

if (PHASE === 'visuels') {
  /* Import DYNAMIQUE : sharp n'est nécessaire qu'ici. La validation doit tourner
     dans un worktree nu, sans node_modules (routine du samedi). */
  const { genererVisuel } = await import('./lib/visuel-social.mjs');
  mkdirSync(join(DOSSIER_IMAGES, 'semaine'), { recursive: true });
  let faits = 0;
  for (const { post } of travail) {
    for (const reseau of FORMATS_VISUELS) {
      const sortie = join(DOSSIER_IMAGES, fichierVisuel(post, reseau));
      if (existsSync(sortie) && !drapeau('force')) continue;
      writeFileSync(sortie, await genererVisuel(post.visuel, post.licence, reseau));
      console.log(`🖼️  ${fichierVisuel(post, reseau)}`);
      faits++;
    }
  }
  console.log(faits ? `${faits} visuel(s) généré(s).` : 'Tous les visuels existent déjà.');
  process.exit(0);
}

if (PHASE === 'attendre') {
  /* `fetch` suit les redirections tout seul : pas de piège du 307 sur l'apex
     qui a fait échouer trois passages de cote-hebdo le 27 août 2026. */
  const urls = travail.flatMap(({ post }) => FORMATS_VISUELS.map((r) => urlVisuel(post, r)));
  const debut = Date.now();
  let restantes = [...urls];
  while (restantes.length && Date.now() - debut < 12 * 60 * 1000) {
    const encore = [];
    for (const u of restantes) {
      const rep = await fetch(u, { method: 'HEAD' }).catch(() => null);
      if (!rep || rep.status !== 200) encore.push(u);
    }
    restantes = encore;
    if (restantes.length) await new Promise((ok) => setTimeout(ok, 10000));
  }
  if (restantes.length) {
    console.error(`::error::Visuels toujours non servis après 12 min : ${restantes.join(', ')}`);
    process.exit(1);
  }
  console.log(`Les ${urls.length} visuel(s) sont servis après ${Math.round((Date.now() - debut) / 1000)} s.`);
  process.exit(0);
}

if (PHASE === 'brouillons') {
  if (SEC) {
    for (const { post } of travail) {
      for (const reseau of RESEAUX) {
        if (post.buffer && post.buffer[reseau] && !REFAIRE) continue;
        const e = construireEnvoi(post, reseau, heureDe(post, reseau));
        /* Sans Buffer, la file est inconnue : la décision affichée la suppose vide. */
        const m = modeEnvoi({ post, pause: PAUSE, enFile: 0, cible: FILE_CIBLE });
        console.log(`\n[dry-run] ${reseau} · ${post.id} · ${e.dueAt} · ${m.brouillon ? `brouillon (${m.raison})` : 'programmé'}\n${e.texte}\n(image : ${e.image})`);
      }
    }
    process.exit(0);
  }

  const { organisation, canaux } = await contexte();
  const jours = travail.map(({ post }) => post.jour).sort();
  const existants = await listerPosts({
    organisation,
    statuts: ['draft', 'scheduled'],
    debut: `${ajouterJours(jours[0], -1)}T00:00:00Z`,
    fin: `${ajouterJours(jours[jours.length - 1], 2)}T00:00:00Z`,
  });

  /* Posts déjà programmés par canal, relais compris : la file ne dépasse jamais
     FILE_CIBLE par la programmation directe (au-delà, brouillon). */
  const programmes = await listerPosts({
    organisation,
    statuts: ['scheduled'],
    debut: maintenant,
    fin: `${ajouterJours(jourParis(maintenant), 120)}T00:00:00Z`,
  });
  const enFile = {};
  for (const p of programmes) enFile[p.channelId] = (enFile[p.channelId] || 0) + 1;
  if (PAUSE) console.log('⏸️  Interrupteur data/social/pause posé : tout part en brouillon.');

  const crees = [];
  const echecs = [];
  for (const { lot, post } of travail) {
    post.buffer = post.buffer || {};
    for (const reseau of RESEAUX) {
      if (post.buffer[reseau] && !REFAIRE) continue;
      const canal = canaux[reseau];
      if (!canal) { console.log(`-  ${reseau} : non connecté, ignoré.`); continue; }
      const envoi = construireEnvoi(post, reseau, heureDe(post, reseau));

      /* Reprise après échec : si un brouillon identique existe déjà (même canal,
         même heure, même texte), on l'ADOPTE au lieu d'en créer un second. */
      const doublon = !REFAIRE && existants.find((p) => p.channelId === canal
        && new Date(p.dueAt).getTime() === new Date(envoi.dueAt).getTime()
        && (p.text || '').trim() === envoi.texte.trim());
      if (doublon) {
        post.buffer[reseau] = doublon.id;
        enregistrer(lot);
        console.log(`↩️  ${reseau} · ${post.id} : post déjà présent (${doublon.id}, ${doublon.status}), adopté.`);
        continue;
      }

      const mode = REFAIRE
        ? { brouillon: true, raison: 'post refait' }
        : modeEnvoi({ post, pause: PAUSE, enFile: enFile[canal] || 0, cible: FILE_CIBLE });
      try {
        const p = await creerPost({ canal, texte: envoi.texte, image: envoi.image, alt: envoi.alt, dueAt: envoi.dueAt, brouillon: mode.brouillon, metadata: envoi.metadata });
        post.buffer[reseau] = p.id;
        /* Écrit tout de suite : un échec plus loin ne doit pas faire recréer ce post. */
        enregistrer(lot);
        if (!mode.brouillon) enFile[canal] = (enFile[canal] || 0) + 1;
        crees.push({ post, reseau, id: p.id, dueAt: envoi.dueAt, brouillon: mode.brouillon, raison: mode.raison });
        console.log(`✅ ${reseau} · ${post.id} : ${p.status} pour le ${p.dueAt}${mode.raison ? ` (${mode.raison})` : ''}`);
      } catch (e) {
        console.error(`❌ ${reseau} · ${post.id} : ${e.message}`);
        echecs.push({ post, reseau, message: e.message });
      }
    }
  }

  /* Email seulement s'il y a quelque chose à faire (décision de Julian du 18/12/2026 :
     pas de récap quand tout est programmé, il regarde Buffer de lui-même). On n'y
     montre que les posts restés en brouillon et ceux que Buffer a refusés. */
  const nbProg = crees.filter((c) => !c.brouillon).length;
  const restes = REFAIRE ? [] : crees.filter((c) => c.brouillon); // un post refait est suivi à la main
  if (restes.length || echecs.length) {
    const jourFr = (j) => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${j}T12:00:00Z`));
    const NOMS = { twitter: 'X', instagram: 'Instagram', facebook: 'Facebook' };
    const parPost = new Map();
    for (const c of [...restes, ...echecs]) {
      if (!parPost.has(c.post.id)) parPost.set(c.post.id, { post: c.post, envois: [] });
      parPost.get(c.post.id).envois.push(c);
    }
    const motif = (c) => (c.message ? `refusé par Buffer, ${c.message}` : `brouillon, ${c.raison}`);
    const etat = (c) => `<span style="color:${c.message ? '#ff6b6b' : '#f5a524'};">${NOMS[c.reseau]} : ${echapperHtml(motif(c))}</span>`;
    const cartes = [...parPost.values()].map(({ post, envois }) => `<tr><td style="padding:18px 24px;border-bottom:1px solid #232a3a;">
      <div style="font-size:15px;color:#e6ebf5;font-weight:bold;">${echapperHtml(jourFr(post.jour))} · ${echapperHtml(PILIERS[post.pilier].libelle)}</div>
      <div style="font-size:12px;color:#7c879c;padding:2px 0 6px;">${echapperHtml(post.licence)}</div>
      <div style="font-size:12px;padding:0 0 10px;">${envois.map(etat).join(' · ')}</div>
      <img src="${urlVisuel(post, 'twitter')}" width="480" style="max-width:100%;border-radius:8px;" alt="">
      <div style="font-size:13px;color:#c9d2e6;padding-top:10px;white-space:pre-wrap;"><b>X</b> : ${echapperHtml(texteX(post))}</div>
      <div style="font-size:13px;color:#c9d2e6;padding-top:8px;white-space:pre-wrap;"><b>Instagram</b> : ${echapperHtml(texteInstagram(post))}</div>
    </td></tr>`).join('');
    const liens = RESEAUX.filter((r) => canaux[r]).map((r) => `<a href="https://publish.buffer.com/channels/${canaux[r]}/drafts" style="color:#2997ff;">Brouillons ${NOMS[r]}</a>`).join(' · ');
    const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
    const aFaire = [
      restes.length ? `<b>Brouillons :</b> ils ne partiront pas sans toi. Lis la raison, corrige si besoin, puis clique <b>Schedule Post</b> dans l'onglet Drafts de Buffer.<br>${liens}` : '',
      echecs.length ? `<b>Refusés :</b> Buffer n'a rien créé pour ces posts. Dis-le dans le fil de la com, on corrige et on relance.` : '',
      nbProg > 1 ? `Les ${nbProg} autres envois sont programmés, rien à faire pour eux.` : nbProg ? 'L\'autre envoi est programmé, rien à faire pour lui.' : '',
    ].filter(Boolean).join('<br><br>');
    const corps = `${cartes}<tr><td style="padding:18px 24px;font-size:13px;color:#c9d2e6;line-height:1.6;">${aFaire}</td></tr>`;
    const morceaux = [];
    if (restes.length) morceaux.push(`${pluriel(restes.length, 'brouillon')} à relire`);
    if (echecs.length) morceaux.push(`${pluriel(echecs.length, 'envoi')} refusé${echecs.length > 1 ? 's' : ''}`);
    const sujet = `⚠️ Buffer : ${morceaux.join(', ')}`;
    const texte = `${sujet}\n\n${[...parPost.values()].map(({ post, envois }) => `- ${jourFr(post.jour)} (${PILIERS[post.pilier].libelle}) : ${envois.map((c) => `${NOMS[c.reseau]} ${motif(c)}`).join(' ; ')}`).join('\n')}\n\n${restes.length ? 'Buffer, onglet Drafts : Schedule Post sur chaque brouillon que tu valides.' : ''}${nbProg ? `\nLes ${nbProg} autres envois sont programmés.` : ''}`;
    await envoyerEmail({ sujet, texte, html: gabarit({ titre: 'Posts de la semaine : à regarder', couleur: echecs.length ? '#ff6b6b' : '#f5a524', corps }) });
  } else if (crees.length) {
    console.log('Tout est programmé : pas d\'email.');
  }

  if (echecs.length) {
    console.error(`::error::Échec sur : ${echecs.map((c) => `${c.reseau} ${c.post.id}`).join(', ')}`);
    process.exit(1);
  }
  console.log(`${crees.filter((c) => !c.brouillon).length} post(s) programmé(s), ${crees.filter((c) => c.brouillon).length} brouillon(s).`);
  process.exit(0);
}

console.error(`Phase inconnue : ${PHASE}`);
process.exit(1);
