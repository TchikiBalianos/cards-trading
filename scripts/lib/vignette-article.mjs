/**
 * Nom de fichier de la vignette sociale d'un article, partagé par le générateur
 * (`scripts/vignettes-sociales.mjs`) et la page du blog (`src/pages/blog/[...slug].astro`).
 *
 * `/assets/` est servi en cache immuable d'un an : une vignette réécrite sous le
 * même nom ne serait revue par personne. Un article corrigé après publication
 * porte donc `vignetteVersion: 2` (puis 3…) dans son frontmatter, et sa vignette
 * prend le suffixe `-v2`, comme le `visuel.version` des posts sociaux.
 *
 * Le frontmatter arrive en nombre côté Astro et en texte côté générateur.
 */
export function nomVignette(slug, version, suffixe = '') {
  const v = Number(version);
  const marque = Number.isInteger(v) && v > 1 ? `-v${v}` : '';
  return `${slug}${marque}${suffixe}.png`;
}

/*
  L'article a-t-il déjà une vignette, sous n'importe quelle version ou format ? Un
  article sans aucune vignette est NOUVEAU : lui seul reçoit un fond IA. Un article
  corrigé (`-v2`) ou à qui il manque un format garde le motif.
*/
export function aDejaUneVignette(slug, fichiers) {
  return fichiers.some((fichier) => {
    if (!fichier.startsWith(slug)) return false;
    return /^(-v\d+)?(-og)?\.png$/.test(fichier.slice(slug.length));
  });
}
