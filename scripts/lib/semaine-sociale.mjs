/*
  Cœur PUR du pipeline social : aucun réseau, aucune lecture de fichier.
  Tout ce qui décide (quel jour, quelle licence, quelle anomalie) vit ici pour
  pouvoir être testé sans Buffer.

  Grille éditoriale, un post par réseau et par jour. Les jours restants sont
  remplis par les automatisations existantes :
    mercredi  relais de l'article du mardi (annonce-buffer)
    vendredi  top des hausses (cote-hebdo)
    samedi    relais de l'article du vendredi (annonce-buffer)
  Le lundi, le mardi, le jeudi et le dimanche appartiennent donc à l'éditorial.
*/

import { semaineNo, planSemaine, AUTRES } from '../prochain-article.mjs';

export const FUSEAU = 'Europe/Paris';

/* Créneaux dans les plages validées par Julian (X 9h-11h, Instagram 11h-16h). */
export const CRENEAUX = { twitter: '10:20', instagram: '11:30' };

/* Le plan gratuit de Buffer plafonne à 10 posts programmés PAR canal. */
export const QUOTA_BUFFER = 10;
/* File tenue à 8 posts programmés par canal (plan de com validé par Julian le
   18/12/2026) : 2 places restent libres pour les relais automatiques et l'actu.
   La programmation directe s'arrête à FILE_CIBLE. Le contrôle ne prévient que
   quand la file est PLEINE (le prochain relais serait refusé) : à 9, une place
   reste libre et ce n'est pas un problème (Julian, 18/12/2026 : un email
   seulement quand il y a quelque chose à faire). */
export const FILE_CIBLE = 8;
export const SEUIL_QUOTA = QUOTA_BUFFER;

export const PILIERS = {
  cote: { libelle: 'Ça vaut combien ?', consigne: 'cote sourcée d’une carte ou d’un produit, jamais de chiffre inventé' },
  actu: { libelle: 'Actu', consigne: 'révélation, calendrier, anecdote cachée, avec source' },
  communaute: { libelle: 'Humour et communauté', consigne: 'post cité, question, « cette sensation quand… »' },
  coulisses: { libelle: 'Coulisses', consigne: 'build in public : ce qui avance sur Cards-Trading, chiffres vérifiés' },
  /* Piliers d'appoint (22/10/2026) : hors de la grille de planEditorial, pour un
     post en plus un jour de relais, à une heure qui évite les créneaux pris. */
  calendrier: { libelle: 'À noter', consigne: 'sorties datées, source officielle de l’éditeur, annoncé et sorti toujours distingués' },
  guide: { libelle: 'Le bon geste', consigne: 'conseil pratique de collectionneur (protéger, ranger, expédier, juger un état), sans chiffre inventé' },
  duel: { libelle: 'Duel', consigne: 'deux cartes ou deux illustrations face à face, vote en commentaire, cotes sourcées si citées' },
  retro: { libelle: 'Rétro', consigne: 'anniversaire d’une extension ou d’une carte culte, date lue à la source' },
};

/* ── Fuseau de Paris ───────────────────────────────────────── */

/* Décalage de Paris par rapport à UTC, en minutes, à un instant donné.
   Passer par Intl évite de coder en dur l'heure d'été : le passage à l'heure
   d'hiver tombe le dimanche 25 octobre 2026, en pleine période utile. */
export function decalageParis(instantMs) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: FUSEAU, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(instantMs));
  const v = (t) => Number(parts.find((p) => p.type === t).value);
  const commeUtc = Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second'));
  return Math.round((commeUtc - instantMs) / 60000);
}

/* « 2026-10-01 » + « 10:20 » (heure de Paris) → instant ISO en UTC. */
export function heureParisVersIso(jour, hhmm) {
  const [a, m, j] = jour.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  const naif = Date.UTC(a, m - 1, j, h, mi);
  let t = naif - decalageParis(naif) * 60000;
  /* Deuxième passe : le décalage se lit à l'instant CORRIGÉ, pas à l'instant naïf,
     sinon un créneau proche du changement d'heure tombe une heure à côté. */
  t = naif - decalageParis(t) * 60000;
  return new Date(t).toISOString();
}

/* Instant ISO → jour civil à Paris (« 2026-10-01 »). */
export function jourParis(iso) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSEAU, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(iso));
  const v = (t) => parts.find((p) => p.type === t).value;
  return `${v('year')}-${v('month')}-${v('day')}`;
}

export function ajouterJours(jour, n) {
  const [a, m, j] = jour.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j + n)).toISOString().slice(0, 10);
}

export function lundiDe(jour) {
  const [a, m, j] = jour.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  return ajouterJours(jour, -((d.getUTCDay() + 6) % 7));
}

/* ── Plan éditorial ────────────────────────────────────────── */

/*
  Mix de licences validé par Julian le 15 décembre 2026 (docs/marketing/strategie.md) :
  ~45 % Pokémon, ~20 % One Piece, ~20 % autres TCG, ~15 % transverse (« mixte »).
  Il se lit sur la semaine ENTIÈRE, relais compris : lundi cote Pokémon, mercredi
  relais de l'article du mardi (Pokémon ou One Piece, une semaine sur deux),
  vendredi top des cotes (Pokémon par défaut), samedi relais de l'article « autre TCG » du vendredi,
  dimanche coulisses (mixte). Le mardi et le jeudi corrigent le reste :
    semaine ancrée Pokémon   mardi One Piece, jeudi One Piece
    semaine ancrée One Piece mardi Pokémon,   jeudi un autre TCG
  Sur deux semaines (14 posts, cotes comptées Pokémon) : Pokémon 6, One Piece 3,
  autres 3, mixte 2, soit 43 / 21 / 21 / 14 %. Le jeudi « autre TCG » n'est jamais celui de
  l'article du vendredi de la même semaine. Aucun état stocké.
*/
export function planEditorial(lundi) {
  const n = semaineNo(new Date(`${lundi}T00:00:00Z`));
  const ancre = planSemaine(n).articles[0].categorie;
  const mardi = ancre === 'pokemon' ? 'one-piece' : 'pokemon';
  const jeudi = ancre === 'pokemon' ? 'one-piece' : AUTRES[(((n + 2) % AUTRES.length) + AUTRES.length) % AUTRES.length];
  return [
    { jour: ajouterJours(lundi, 0), pilier: 'cote', licence: 'pokemon' },
    { jour: ajouterJours(lundi, 1), pilier: 'actu', licence: mardi },
    { jour: ajouterJours(lundi, 3), pilier: 'communaute', licence: jeudi },
    { jour: ajouterJours(lundi, 6), pilier: 'coulisses', licence: 'mixte' },
  ].map((c) => ({
    ...c,
    id: `${c.jour}-${c.pilier}`,
    creneaux: {
      twitter: heureParisVersIso(c.jour, CRENEAUX.twitter),
      instagram: heureParisVersIso(c.jour, CRENEAUX.instagram),
    },
  }));
}

/* Répartition des licences sur les créneaux d'un fichier de semaine. */
export function repartition(posts) {
  const c = {};
  for (const p of posts) c[p.licence] = (c[p.licence] || 0) + 1;
  return c;
}

/* ── Contrôle ──────────────────────────────────────────────── */

export const SERVICES = ['twitter', 'instagram', 'facebook'];
const EN_ATTENTE = new Set(['draft', 'needs_approval']);
const PART_OU_PARTI = new Set(['scheduled', 'sending', 'sent']);

/*
  `posts` : { id, status, dueAt, channelService } lus dans Buffer.
  Renvoie une liste d'anomalies, vide si tout va bien. Trois familles :

  - brouillon_perime / brouillon_non_valide : un brouillon daté ne part JAMAIS
    tout seul, c'est le piège du circuit « validation dans Buffer ». Le seul
    signal qui compte est donc : un brouillon dont l'heure approche.
  - manquant : un jour éditorial sans aucun post sur un réseau.
  - doublon : le même texte deux fois le même jour sur un réseau (un post créé
    deux fois). Deux posts DIFFÉRENTS le même jour ne sont pas une anomalie : le
    jeudi, le relais de la cote s'ajoute au post éditorial, et chaque semaine
    l'ancienne règle envoyait une fausse alerte (corrigé le 18/12/2026).
  - echec : Buffer a refusé ou raté un post récent (statut « error »). Les posts
    de Julian sur TikTok sont hors périmètre, seuls X et Instagram sont lus.
  - quota : la file approche des 10 posts, au-delà les relais automatiques
    échouent en LimitReachedError.
*/
/*
  « manquant » ne regarde que les 2 prochains jours. Plus loin, l'alerte serait
  du bruit : la semaine suivante n'est écrite que le samedi par la routine, et
  un vendredi soir « lundi est vide » est normal. Le samedi et le dimanche, c'est
  l'absence du FICHIER de la semaine qui prévient (semaine-sociale.mjs).
*/
/* `services` : ceux qu'on contrôle. Le contrôle quotidien passe les canaux réellement
   connectés dans Buffer, sans quoi un réseau absent passerait pour un jour manquant. */
/* Un texte absent ne ressemble à rien : chaque post garde alors sa propre empreinte. */
export function empreinteTexte(p) {
  if (!p.text) return `#${p.id}`;
  return p.text.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 100);
}

export function analyser({ posts, maintenant, horizonJours = 8, horizonManquant = 2, editorial = true, services = SERVICES }) {
  const anomalies = [];
  const aujourdhui = jourParis(maintenant);
  const fin = ajouterJours(aujourdhui, horizonJours);
  const jourSuivant = ajouterJours(aujourdhui, 1);

  for (const service of services) {
    const duReseau = posts.filter((p) => p.channelService === service && p.dueAt);
    const parJour = {};
    for (const p of duReseau) (parJour[jourParis(p.dueAt)] ||= []).push(p);

    for (const p of duReseau) {
      if (p.status === 'error' && new Date(p.dueAt) > new Date(new Date(maintenant).getTime() - 3 * 86400000)) {
        anomalies.push({ type: 'echec', service, jour: jourParis(p.dueAt), id: p.id });
      }
      if (!EN_ATTENTE.has(p.status)) continue;
      const j = jourParis(p.dueAt);
      if (new Date(p.dueAt) <= new Date(maintenant)) {
        anomalies.push({ type: 'brouillon_perime', service, jour: j, id: p.id });
      } else if (j <= jourSuivant) {
        anomalies.push({ type: 'brouillon_non_valide', service, jour: j, id: p.id });
      }
    }

    for (const [jour, liste] of Object.entries(parJour)) {
      if (jour < aujourdhui || jour > fin) continue;
      /* Un brouillon périmé ne compte pas : il ne partira pas. */
      const vivants = liste.filter((p) => PART_OU_PARTI.has(p.status) || (EN_ATTENTE.has(p.status) && new Date(p.dueAt) > new Date(maintenant)));
      const parTexte = {};
      for (const p of vivants) (parTexte[empreinteTexte(p)] ||= []).push(p);
      for (const memes of Object.values(parTexte)) {
        if (memes.length > 1) anomalies.push({ type: 'doublon', service, jour, ids: memes.map((p) => p.id) });
      }
    }

    if (editorial) {
      for (let i = 1; i <= horizonManquant; i++) {
        const jour = ajouterJours(aujourdhui, i);
        const iso = new Date(`${jour}T12:00:00Z`).getUTCDay(); // 0 = dimanche
        const editorialJour = [1, 2, 4, 0].includes(iso);
        if (editorialJour && !(parJour[jour] || []).length) {
          anomalies.push({ type: 'manquant', service, jour });
        }
      }
    }

    const files = duReseau.filter((p) => p.status === 'scheduled').length;
    if (files >= SEUIL_QUOTA) anomalies.push({ type: 'quota', service, file: files, plafond: QUOTA_BUFFER });
  }
  return anomalies;
}

const LIBELLES = {
  echec: (a) => `${nomService(a.service)} : le post du ${a.jour} est en erreur dans Buffer, il n'est pas parti.`,
  semaine_absente: (a) => `Aucun fichier data/social/${a.semaine}.json : la semaine du ${a.semaine} n'est pas préparée.`,
  brouillon_perime: (a) => `${nomService(a.service)} : brouillon du ${a.jour} jamais programmé, son heure est passée, il ne partira pas.`,
  brouillon_non_valide: (a) => `${nomService(a.service)} : brouillon du ${a.jour} pas encore programmé dans Buffer, il ne partira pas sans ton clic.`,
  manquant: (a) => `${nomService(a.service)} : aucun post prévu le ${a.jour}.`,
  doublon: (a) => `${nomService(a.service)} : le même post ${a.ids.length} fois le ${a.jour}, supprime le double dans Buffer.`,
  quota: (a) => `${nomService(a.service)} : file pleine (${a.file} posts programmés sur ${a.plafond} autorisés), le prochain relais automatique sera refusé.`,
};

export function nomService(s) {
  return { twitter: 'X', instagram: 'Instagram', facebook: 'Facebook' }[s] || s;
}

export function decrire(anomalie) {
  return LIBELLES[anomalie.type](anomalie);
}
