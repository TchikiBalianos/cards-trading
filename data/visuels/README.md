# Bibliothèque de visuels

Ce dossier dit **quel visuel va avec quel post**, d'où il vient et sous quelle licence. Le dépôt
est public : on n'y garde que des liens et nos propres fichiers, jamais l'image d'un tiers.
Inventaire du 16 décembre 2026, conditions lues à la source ce jour-là.

| Fichier | Contenu |
|---|---|
| `vivier.json` | Photos d'ambiance (Unsplash, nos photos, photos de la commu avec accord écrit) |
| `sources-cartes.json` | Source des scans de cartes par licence, conditions d'usage, statut |
| `gifs.json` | Gifs Pixabay classés par émotion, et nos boucles maison |
| `maquettes/` | Maquettes des nouveaux modèles, rendues par `scripts/maquettes-visuels.mjs` |

## La règle de choix

| Le post parle de | Visuel | Source |
|---|---|---|
| Une carte précise (cote, top, chase card) | Le scan de **cette** carte : nom, numéro, extension, langue, version | `sources-cartes.json` |
| Une évolution de cote | Avant / après (`maquettes/avant-apres-*.png`) ou boucle compteur | Généré, données de `data/cotes/` |
| Un top ou un guide | Carrousel Instagram, une carte par diapo | Généré |
| Une réaction, de l'humour | Une boucle maison d'abord, sinon un gif Pixabay de la bonne émotion | `gifs.json` |
| Une ambiance (collection, binder) | Photo | `vivier.json` |
| Un produit ou une extension | Packshot ou visuel d'annonce, repris à sa source et crédité (admis depuis le 17/12, décision de Julian) | `vivier.json`, licence `produit` |

## Scans de cartes : où en est chaque licence

| Licence | Statut | Source | Ce qui compte |
|---|---|---|---|
| Pokémon | en service | TCGdex | Toutes langues dont le français ; aucune licence d'image publiée, usage éditorial déjà en place |
| Magic | à trancher | Scryfall | Carte entière, artiste et copyright visibles, aucun logo sur la carte ; politique de Wizards réservée au contenu gratuit |
| Yu-Gi-Oh! | à trancher | YGOPRODeck | Anglais seulement ; télécharger une fois et héberger, jamais de lien direct répété (bannissement d'IP) |
| One Piece | bloqué | aucune | Site Bandai : reproduction interdite sans permission ; optcgapi ne dit rien des images |
| Lorcana | bloqué | Lorcast à vérifier | Conditions non lues ; le Community Code de Ravensburger ne parle pas des images |
| Dragon Ball | bloqué | aucune | Mêmes réserves Bandai que One Piece |
| Riftbound | à trancher | Riot API | Clé d'application ou licence écrite ; usage commercial encadré |
| Star Wars | bloqué | aucune | Hors catalogue du lancement |

« À trancher » : Cards-Trading est une marketplace, donc un usage commercial, alors que la
plupart de ces politiques visent le contenu de fans gratuit. La décision du 17/12 sur les
visuels de produits ne couvre pas ces scans.

**Règles communes à tout scan** : carte entière, jamais rognée sur l'illustrateur ni le copyright ;
ni déformée, ni floutée, ni recolorée ; notre logo à côté de la carte, jamais dessus ;
l'illustrateur crédité sur le visuel ; rien qui laisse croire à un partenariat avec l'éditeur.

## Gifs : nos boucles, GIPHY et Pixabay

Les gifs de réaction des comptes TCG viennent d'animés et de séries, surtout via GIPHY. **GIPHY est
admis depuis le 17 décembre 2026** (décision de Julian) sur X et Facebook, avec les règles de
`gifs.json` (`giphy`) : chaîne officielle de l'ayant droit de préférence, page du gif dans les
`sources` du post, retrait dès la première réclamation. Ses conditions visent un usage « personnel
et non commercial » ; Julian estime que Cards-Trading, sans société ni chiffre d'affaires, reste dans
ce cadre. Tenor reste exclu : ses conditions interdisent l'usage commercial et son API a fermé.

Pixabay (Pixabay Content License) permet l'usage commercial sans crédit obligatoire, interdit la
revente du gif seul et conseille de retirer logos et marques. `gifs.json` en retient 18, ouverts un
par un, classés en dix émotions (hype, déception, choc, colère, argent, ça chauffe, célébration,
attente, ironie, hésitation). Écartés : les gifs marqués « AI generated » et les personnes
reconnaissables. Leur style est générique (émojis, animaux, pictos) : ils dépannent, ils ne font
pas une identité.

L'identité vient de **nos boucles**, fabriquées par script à partir de nos données : compteur de
cote avec reflet holo (maquette faite), puis avant / après qui alterne, compte à rebours avant une
sortie, tirage de trois cartes face cachée. MP4 en reel sur Instagram, vidéo ou gif sur X.

## Les maquettes

`scripts/maquettes-visuels.mjs` rend, à partir du podium international du 19 novembre 2026 (cote
Cardmarket lue par TCGdex, scans TCGdex) :

- `avant-apres-x.png` (1200×675) et `avant-apres-instagram.png` (1080×1350) : moyenne 30 jours,
  cote du jour, écart en badge vert, source et date du relevé en petit ;
- `carrousel-1-couverture.png` à `carrousel-4-*.png` : couverture en éventail puis une carte par
  diapo, compteur 1/4 ;
- `boucle-cote-reel.mp4` (1080×1350), `boucle-cote-x.mp4` (1280×720) et `boucle-cote-x.gif`
  (800 px, 15 i/s) : 5 secondes, défilement de la cote puis reflet holo.

Le rendu tourne sur GitHub (`maquettes-visuels.yml`), où `assets.tcgdex.net` répond : un push sur
une branche `claude/**` qui touche le script committe les maquettes sur cette branche ; lancé à la
main sur `main`, il les dépose en artefact sans rien committer. Hors réseau, `SCAN_ESSAI=<png>`
remplace les scans par une image locale pour régler la mise en page.

## Essai du gif vers X via Buffer (16 décembre 2026)

Le connecteur Buffer de Claude ne téléverse toujours pas (« requires additional permissions »).
L'essai est donc passé par la clé du dépôt (`essai-gif-buffer.yml`, même client que le circuit) :
`boucle-cote-x.gif` (800×450, 5 s, 340 Ko) envoyé par URL dans un **brouillon X** daté du
15 janvier 2027, jamais programmé. Buffer l'accepte et le garde en `image/gif`. Ce qui reste à
voir : l'animation une fois publiée sur X, qu'un brouillon ne montre pas. Pour la production, le
gif doit être servi depuis `public/assets/social/` comme les autres visuels (une URL de branche
GitHub n'est pas faite pour durer). Brouillon à supprimer dans Buffer après coup d'œil.

Ce sont des maquettes : le circuit des posts (`brouillons-sociaux.yml`) ne joint encore qu'une
image par post. Brancher le carrousel et la vidéo demande de faire évoluer `visuel-social.mjs` et
le relais Buffer (phase 2 du plan de com).
