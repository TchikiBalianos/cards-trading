# Posts éditoriaux X, Instagram et Facebook

Texte sorti de `CLAUDE.md` le 25 octobre 2026 pour alléger le contexte de chaque session, conservé tel quel.
À lire avant de préparer, valider ou modifier les posts, leurs visuels ou les cartes Build in Public.
Les pièges de l'API Buffer (brouillon daté, `editPost`, quotas, étiquettes) sont dans `.claude/rules/buffer-api.md`,
qui se charge seul sur les scripts Buffer.

## Posts éditoriaux X et Instagram : un par jour, validés dans Buffer

Depuis le 29 septembre 2026, les réseaux ne se limitent plus au relais des articles.
Un post par réseau et par jour, mix **Pokémon ~45 % / One Piece ~20 % / autres TCG ~20 % / transverse ~15 %**
(validé le 15 décembre 2026, relais compris, codé dans `planEditorial`), inspirée de
@ActuPokemon7 (actu, cotes, humour) et @pokeitem_ (build in public).

**Grille.** Les relais automatiques tiennent le mercredi (article du mardi), le vendredi
(cotes) et le samedi (article du vendredi). L'éditorial prend les quatre autres jours,
calculés par `planEditorial` dans `scripts/lib/semaine-sociale.mjs` :

| Jour | Pilier | Licence |
|---|---|---|
| Lundi | « Ça vaut combien ? » (cote sourcée) | Pokémon |
| Mardi | Actu (révélation, calendrier, anecdote) | One Piece si l'article du mardi est Pokémon, sinon Pokémon |
| Jeudi | Humour et communauté | One Piece si l'article du mardi est Pokémon, sinon un autre TCG (jamais celui de l'article du vendredi) |
| Dimanche | Coulisses (build in public) | mixte |

Créneaux : X 10h20, Instagram 11h30 (heure de Paris, converties par `Intl`, le
passage à l'heure d'hiver tombe le 25 octobre 2026). TikTok reste le compte personnel de
Julian, hors périmètre. **Facebook** (page Cards Trading) y entre le 23 octobre 2026 : même
légende qu'Instagram, où « lien du site en bio » devient un vrai lien (`texteFacebook`), même
visuel portrait, même heure ; les relais d'articles et de cotes y partent aussi.

**Sortie du jour** (Julian, 30 octobre 2026) : un post qui annonce une sortie le jour même part
**le matin** sur Instagram et Facebook (`instagram.heure` à 09:30), sans attendre 11h30 ou 15h00.

**Circuit** (plan de com validé par Julian le 18 décembre 2026). La tâche planifiée cloud
du samedi écrit `data/social/<lundi>.json`, le fait relire, ouvre la pull request et la
fusionne (elle remplace la tâche Desktop `social-cards-trading-semaine`, désactivée). La
fusion déclenche `brouillons-sociaux.yml` : validation, visuels (`scripts/lib/visuel-social.mjs`,
modèles texte, carte, cartes (quatre scans), photo), commit, attente du 200 en production, puis envoi à Buffer :

- **programmé** à son heure si le post porte `relecture.verdict: "ok"`, si l'interrupteur
  `data/social/pause` est absent et si le canal a moins de `FILE_CIBLE` (8) posts
  programmés, relais compris ;
- sinon **brouillon daté**, avec la raison dans l'email récapitulatif : Julian corrige
  si besoin et clique **Schedule Post**.

**Pas d'email pour rien** (Julian, 18/12/2026) : quand tout est programmé, aucun email ne
part, Julian regarde Buffer de lui-même. L'email ne part que s'il reste un brouillon (avec sa
raison) ou un envoi refusé par Buffer, et ne montre que ces posts-là. Julian garde au moins
24 heures pour déprogrammer un post (`valider` refuse un jour qui n'est pas au moins le
lendemain). `controle-social.yml` (quotidien, 15:30 UTC) ne prévient que si quelque chose
cloche : brouillon dont l'heure approche, jour éditorial vide, post en erreur, le même post
deux fois le même jour, file pleine (10 sur 10). Deux posts différents le même jour, ou une
file à 9, ne sont pas des problèmes.

**Changer le visuel d'un post déjà dans Buffer**, le jour même compris : modifier `visuel`, monter
`visuel.version`, fusionner, puis `gh workflow run brouillons-sociaux.yml -f fichier=data/social/<lundi>.json
-f refaire=<id>`. Les nouveaux posts arrivent en brouillon. ⚠️ L'ancien reste programmé : le supprimer dans
Buffer avant de programmer le nouveau, sinon le post part deux fois.

**Relecture automatique** : le champ `relecture` (`verdict` `ok` ou `a-revoir`, `le`, `par`,
`notes` obligatoires si `a-revoir`) est écrit par la tâche du samedi après sa relecture, et
contrôlé par `valider`. Un post sans ce champ (écrit à la main) part en brouillon.

```bash
node scripts/semaine-sociale.mjs --plan                       # grille de la semaine à préparer
node scripts/brouillons-sociaux.mjs --valider                 # règles éditoriales, sans réseau
node scripts/brouillons-sociaux.mjs --phase=brouillons --dry-run
node scripts/semaine-sociale.mjs --controle --dry-run         # exige BUFFER_API_KEY
```

### Règles éditoriales, refusées par `valider` avant tout envoi

Aucun tiret long. Un prix, un pourcentage ou une cote exige `sources` (liens lus en
entier, règle du 22 septembre 2026 sur les chiffres). X : 280 caractères pondérés comme X les compte (`poidsX`, `scripts/lib/brouillons.mjs` :
un lien pèse 23 ; la puce `•`, `…`, `€` et les emoji pèsent 2), 2 hashtags au plus. Instagram : 5 hashtags au plus, aucun lien (« lien du site en bio »).
Une photo exige un `credit`, porté par le visuel et **jamais dans la légende** (Julian,
23 octobre 2026).

**Lexique des raretés Pokémon** (Julian, 18 octobre 2026) : les fans français disent **AR**
(une étoile dorée, « Illustration rare »), **ALT** (deux étoiles dorées, « Illustration
spéciale rare ») et **GOLD** (trois étoiles dorées, « Méga Hyper Rare »). TCGdex renvoie les
noms officiels : les traduire. `valider` refuse les noms officiels dans les textes comme sur
le visuel. Depuis le 21 octobre 2026, la règle vaut aussi pour les **articles Pokémon** : le
nom officiel n'y est admis qu'entre parenthèses juste après le terme des fans, et l'email de
relecture signale tout écart (`points_de_vigilance`, lexique partagé dans `lexique.mjs`).
**Une phrase par ligne** : `unePhraseParLigne` (dans `brouillons.mjs`) passe à la
ligne après chaque fin de phrase au moment de l'envoi à Buffer, sans toucher aux listes
numérotées, aux abréviations ni aux citations.

**Bibliothèque de visuels** (`data/visuels/README.md`, 16 décembre 2026) : quel visuel pour quel post, sources de scans par licence et leurs conditions (`sources-cartes.json`), gifs Pixabay par émotion et boucles maison (`gifs.json`), maquettes avant / après, carrousel et boucle de cote. Une carte nommée dans le texte impose le scan de cette carte.

**Vivier de photos** (`data/visuels/vivier.json`, 22 octobre 2026) : le catalogue des photos
réutilisables pour un visuel `photo`, avec auteur, licence, page source et sujets. Le dépôt
étant public, il ne garde que des liens. Quatre licences admises, contrôlées par
`vivier.test.mjs` : `unsplash`, `propre` (photo de Cards-Trading servie sous
`public/assets/social/photos/`, sans visage ni donnée personnelle), `autorisation` (photo
de la communauté, avec le lien de l'accord écrit dans `preuve`) et, depuis le 17 décembre
2026 (décision de Julian), `produit` : le packshot ou le visuel d'annonce d'un produit TCG
(ETB, display, coffret, booster), repris **à sa source** (site de l'éditeur, kit presse, fiche
produit d'un revendeur, lien dans `page`), nommé dans `produit`, crédité à l'éditeur et sans
retouche. Jamais la capture du post d'un autre compte : `verifierSpec` refuse toute image
hébergée par un réseau social. Les photos, montages et gabarits des autres comptes restent exclus.

**Posture envers les revendeurs** (17 décembre 2026, décision de Julian) : une marketplace a
besoin des revendeurs en volume, ce sont nos futurs vendeurs. Ni moquerie ni stigmatisation ;
on montre des faits et des prix sans prendre parti. `valider` refuse « scalper » et ses
variantes (`ecartsDePosture`, `scripts/lib/lexique.mjs`).

**Piliers d'appoint** (22 octobre 2026) : `calendrier`, `guide`, `duel` et `retro`, hors de
la grille de `planEditorial`, pour un post en plus un jour de relais (heure décalée, X
10:50, Instagram 15:00). **Occasionnels** (Julian, 25 octobre 2026) : au plus un par semaine,
ajouté à la main et seulement quand il y a un vrai sujet (des sorties à dater, un vrai
anniversaire). La routine du samedi n'en écrit jamais.

Une photo dont la licence n'exige pas de crédit (aujourd'hui Unsplash seul,
`HOTES_CREDIT_FACULTATIF` dans `visuel-spec.mjs`) garde son `credit` dans la spec, mais il
quitte le visuel X ; il reste sur celui d'Instagram, où la photo est centrée entre deux
bandes de flou (décisions de Julian, 14 octobre 2026). Ajouter un hébergeur à la liste
seulement après avoir lu sa licence à la source. Un visuel refait après publication porte
`visuel.version` (2, 3…) : son fichier prend le suffixe `-v2`, et le circuit l'utilise ensuite
pour les autres réseaux.

**Le post cité est notre meilleur format sur X** : le lien du post d'origine en fin de
texte a donné nos meilleures impressions (430 et 342, contre environ 200 pour un relais
d'article). @pokeitem_ tire son record d'une vidéo d'humour qui parle à tous, 60 fois sa
médiane : l'humour communautaire n'est pas du remplissage.

**Ce que ce système ne fait pas** : le temps réel. Les alertes de réapprovisionnement,
premier moteur de portée d'@ActuPokemon7, ne se planifient pas une semaine à l'avance.
Julian a choisi de ne pas les couvrir.

### Build in Public : les cartes « Set de base »

Le post « coulisses » du dimanche est une carte numérotée d'un set (visuel `type: "bip"`,
`scripts/lib/carte-bip.mjs`), tirée d'une banque d'épisodes **privée**, hors de ce dépôt.
Charte complète : `docs/build-in-public/charte.md`. Le numéro compte les posts de la
saison, jamais l'avancement du MVP. La validation refuse toute fuite (clé, IP, email,
chemin) dans les textes de la carte, et les lignes trop longues plutôt que de les couper.
La police DejaVu Sans Mono est installée par `brouillons-sociaux.yml` : sans elle, les
bordereaux en chasse fixe débordent.

### Fonds des visuels : motifs dessinés, image IA pour les nouveaux articles seulement

Le fond IA de Pollinations.ai est tombé le 29 septembre 2026 (HTTP 402 depuis l'accès
anonyme, puis 500 sur limite de débit en amont, le nouvel accès `gen.pollinations.ai`
exigeant une clé). `scripts/lib/motifs.mjs` l'a remplacé : huit familles en SVG (rayons,
hexagones, courbes de niveau, demi-teinte, constellation, vagues, diagonales, orbites),
choisies et déclinées par le slug de l'article ou le titre du post, à la couleur
d'accent de la licence. Sans réseau, sans clé, et le même slug redonne toujours la
même image.

**Image IA : les vignettes des nouveaux articles seulement** (décision de Julian du
30 novembre 2026 ; Cloudflare Workers AI, FLUX.2 klein 9B, `scripts/lib/fond-ia.mjs`).
Les visuels des posts éditoriaux (`data/social`, `brouillons.mjs`) restent sur le motif.
La vignette d'article étant jointe aux relais (`annonce-buffer.mjs`), l'image y paraît aussi.

- **Nouveau** veut dire : aucune vignette encore, sous aucune version. Un article corrigé
  (`vignetteVersion`), un format manquant ou un `--force` sur l'existant donnent le motif.
- **Repli sur le motif**, avec une ligne `::warning::` dans le journal : secret absent,
  HTTP 500, quota, filtre de contenu, délai de 60 s, image illisible ou quasi uniforme.
  La publication n'est jamais bloquée.
- **Coût** : une image par article (les deux formats en sont deux recadrages), environ
  1 364 neurones sur 10 000 gratuits par jour, 4 images au plus par passage, aucune
  relance, plus aucun appel après un 401, 403 ou 429.
- **Règles** : huit scènes sans carte réelle, personnage, licence nommée, texte ni
  présence humaine (la scène avec des mains échouait en HTTP 500), teintées à la couleur
  de la licence. Rien de l'article n'est envoyé au modèle. Tenues par `fond-ia.test.mjs`.
- ⚠️ **Personne ne relit l'image avant sa mise en ligne.** Pour écarter une image ratée,
  poser `vignetteVersion: 2` au frontmatter et régénérer (voir `docs/blog-publication.md`) :
  la page du blog prend la vignette `-v2`, au motif. Les relais, eux, joignent toujours la
  vignette d'origine : un relais pas encore parti l'emportera.
- **Aperçu** sur des articles publiés, sans toucher à `public/`, images dans l'artefact
  `images-ia-test` (l'image d'une vraie publication sera générée à nouveau) :
  `gh workflow run essai-images-ia.yml -f slugs=<slug1>,<slug2>`. Il puise dans les mêmes
  10 000 neurones par jour que la publication : pas d'aperçu de quatre articles avant celle
  du jour, qui prendrait le motif sur un 429. Avec `essai` coché, il rend le motif sans appel.
  En local, sans les secrets, `--slug` avec `VIGNETTES_SORTIE` rend le motif.
- **Poids** : le PNG d'un fond IA est réduit à une palette (0,2 à 0,3 Mo au lieu de
  0,8 à 1,3 Mo) ; celui d'un motif ne change pas.

⚠️ **Ne jamais `--force` sur l'existant.** Régénérer une vignette publiée change l'image
sous la même URL, alors que `/assets/` est servi en cache immuable d'un an : personne ne
la reverrait. Les vignettes antérieures gardent leur fond d'origine.
`VIGNETTES_SORTIE=<dossier>` permet de juger un rendu sans toucher à `public/` : le
dossier étant vide, chaque article y passe pour nouveau, d'où `--slug=<slug1>,<slug2>`.
