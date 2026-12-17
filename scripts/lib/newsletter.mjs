/**
 * Logique pure du digest hebdomadaire (scripts/newsletter-hebdo.mjs),
 * isolée pour être testée sans Resend ni git.
 *
 * Deux trous corrigés le 17 décembre 2026, qui ont fait que le digest du
 * 12 décembre n'a rien créé et qu'aucun abonné n'a reçu les deux articles
 * de décembre :
 *
 * 1. La fenêtre « 7 jours avant le samedi » se calculait sur `pubDate`.
 *    Or un article est souvent fusionné (ou sorti de brouillon par
 *    publie-articles.yml) plusieurs jours APRÈS sa `pubDate` : poings-fluides
 *    (pubDate 1er décembre, en ligne le 6) et FB12 Reach the God (pubDate
 *    5 décembre, fusionné le 9) n'étaient plus dans la fenêtre au samedi
 *    suivant, et pas encore en ligne au samedi précédent. On compte donc
 *    désormais à partir de la date de MISE EN LIGNE (premier commit où le
 *    fichier n'est plus `draft: true`), et la plus tardive des deux gagne.
 *
 * 2. La fenêtre part du dernier digest réellement ENVOYÉ (sa date de
 *    création, c'est-à-dire l'instant où son contenu a été figé), au lieu
 *    de 7 jours fixes. Un brouillon resté sans envoi est remplacé le samedi
 *    suivant : ses articles passent dans le suivant au lieu d'être perdus.
 *    Bornée entre 7 et 21 jours pour ne jamais ressortir un vieux fonds.
 */

export const JOUR_MS = 24 * 60 * 60 * 1000;
export const FENETRE_MIN_MS = 7 * JOUR_MS;
export const FENETRE_MAX_MS = 21 * JOUR_MS;

/* Resend renvoie « 2026-12-05 19:28:25.603046+00 » : espace au lieu de T
   et décalage sans minutes, que Date ne lit pas partout. */
export function dateResend(texte) {
  if (!texte) return null;
  const iso = String(texte).trim().replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00');
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : null;
}

/* Début de la fenêtre : création du dernier digest envoyé, ramenée entre
   7 et 21 jours avant maintenant. Sans digest envoyé connu : 7 jours. */
export function debutFenetre(dernierEnvoiCree, maintenant = Date.now()) {
  const auPlusTot = maintenant - FENETRE_MAX_MS;
  const auPlusTard = maintenant - FENETRE_MIN_MS;
  if (!Number.isFinite(dernierEnvoiCree)) return auPlusTard;
  return Math.min(auPlusTard, Math.max(auPlusTot, dernierEnvoiCree));
}

/* Création du plus récent digest parti, parmi la liste des broadcasts. */
export function dernierDigestEnvoye(broadcasts, prefixe) {
  let plusRecent = null;
  for (const b of broadcasts || []) {
    if (b.status !== 'sent' || !b.name?.startsWith(prefixe)) continue;
    const t = dateResend(b.created_at);
    if (t !== null && (plusRecent === null || t > plusRecent)) plusRecent = t;
  }
  return plusRecent;
}

/* Date retenue pour un article : la plus tardive de `pubDate` et de la
   mise en ligne (null si git ne la connaît pas). */
export function dateEffective(pubDate, miseEnLigne) {
  const pub = new Date(pubDate).getTime();
  if (!Number.isFinite(pub)) return null;
  return Number.isFinite(miseEnLigne) ? Math.max(pub, miseEnLigne) : pub;
}

export function dansLaFenetre({ pubDate, miseEnLigne }, debut, maintenant = Date.now()) {
  const pub = new Date(pubDate).getTime();
  /* Un article programmé (pubDate future) n'est pas encore sorti. */
  if (!Number.isFinite(pub) || pub > maintenant) return false;
  const eff = dateEffective(pubDate, miseEnLigne);
  return eff > debut && eff <= maintenant;
}

/* Le podium le plus récent de moins de 7 jours, tous marchés confondus
   (Pokémon dans podiums-hebdo.json, One Piece dans podiums-one-piece.json).
   Plus vieux : cote-hebdo a raté son passage, mieux vaut omettre la
   section que republier une donnée périmée « de la semaine ». */
export function podiumRecent(historiques, maintenant = Date.now()) {
  let choisi = null;
  for (const h of historiques) {
    if (!Array.isArray(h) || h.length === 0) continue;
    const dernier = h[h.length - 1];
    const t = new Date(dernier?.date).getTime();
    if (!Number.isFinite(t) || maintenant - t > FENETRE_MIN_MS) continue;
    if (!dernier.podium?.length) continue;
    if (!choisi || t > new Date(choisi.date).getTime()) choisi = dernier;
  }
  if (!choisi) return null;
  /* One Piece n'a pas de `refLongue` : son identifiant (« OP16-118 ») est
     déjà la référence d'impression complète. */
  if (choisi.marche === 'op') {
    return { ...choisi, podium: choisi.podium.map((c) => ({ ...c, refLongue: c.refLongue || c.id })) };
  }
  return choisi;
}

/*
  Envoi programmé (décision de Julian du 17 décembre 2026) : le digest du
  samedi part le DIMANCHE À 10 H, heure de Paris, et reste annulable
  jusque-là depuis le dashboard Resend. Si le run du samedi est retardé
  au point de laisser moins de 4 h avant 10 h dimanche (GitHub a déjà
  lancé le cron un dimanche à 4 h 14 de Paris), on garde 4 h de délai.
*/
export const DELAI_MIN_MS = 4 * 60 * 60 * 1000;

function heureParis(t) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false,
    }).formatToParts(new Date(t)).map((x) => [x.type, x.value]),
  );
  return { annee: +p.year, mois: +p.month, jour: +p.day, heure: +p.hour % 24, minute: +p.minute, jourSemaine: p.weekday };
}

export function dimancheDixHeuresParis(maintenant = Date.now()) {
  for (let i = 0; i <= 7; i++) {
    const { annee, mois, jour, jourSemaine } = heureParis(maintenant + i * JOUR_MS);
    if (jourSemaine !== 'Sun') continue;
    /* Heure d'hiver (UTC+1) ou d'été (UTC+2) : on garde celle qui tombe
       à 10 h à Paris. */
    for (const decalage of [1, 2]) {
      const t = Date.UTC(annee, mois - 1, jour, 10 - decalage);
      const h = heureParis(t);
      if (h.heure === 10 && h.minute === 0 && t > maintenant) return Math.max(t, maintenant + DELAI_MIN_MS);
    }
  }
  return maintenant + DELAI_MIN_MS;
}
