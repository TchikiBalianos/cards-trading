/*
  Essai : un gif animé passe-t-il de Buffer à X ? Crée UN brouillon sur le canal
  X, jamais programmé (saveToDraft), avec le gif en pièce jointe, puis relit le
  post pour voir ce que Buffer a gardé. Le brouillon ne part qu'après un clic
  « Schedule Post » : il ne publie rien.

    node scripts/essai-gif-buffer.mjs <url-du-gif>

  Lancé par essai-gif-buffer.yml (clé BUFFER_API_KEY). Premier essai le
  16 décembre 2026 avec data/visuels/maquettes/boucle-cote-x.gif.
*/

import { contexte, creerPost, graphql } from './lib/buffer.mjs';

const url = process.argv[2];
if (!/^https:\/\/\S+\.gif$/.test(url || '')) throw new Error('Donner l’URL publique d’un .gif');

const { canaux } = await contexte();
const canal = canaux.twitter;
if (!canal) throw new Error('Canal X introuvable dans Buffer.');

const post = await creerPost({
  canal,
  texte: 'ESSAI GIF (brouillon technique, ne pas programmer) : boucle de cote animée.',
  image: url,
  alt: 'Essai de boucle animée : la cote de Méga-Gardevoir-ex défile de 124,34 € à 146,80 €.',
  dueAt: '2027-01-15T10:00:00+01:00',
  brouillon: true,
});
console.log(`✓ brouillon créé : ${post.id} (${post.status})`);

/* Relecture : on demande le post brut, sans présumer du schéma des assets. */
const d = await graphql(
  `query ($input: PostInput!) { post(input: $input) { id status channelService
     assets { __typename ... on ImageAsset { source mimeType thumbnail } } } }`,
  { input: { id: post.id } },
).catch((e) => ({ erreur: e.message }));
console.log(JSON.stringify(d, null, 2));
