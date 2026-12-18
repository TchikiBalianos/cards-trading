# Stratégie marketing et communication organique

*Rédigée le 4 décembre 2026, validée par Julian le 15 décembre 2026. Document vivant : chaque fil du projet
Claude « Cards Trading » le relit avant de travailler et y consigne ses décisions dans le journal en bas de page.*

⚠️ **Dépôt public.** Ici, jamais de chiffre de trafic ou d'inscrits, jamais de nom, email ou téléphone d'un contact,
ambassadeur ou influenceur. Ces données vivent dans un tableur privé (Google Drive), hors du dépôt.

## 1. Objectif

**Une seule métrique pilote jusqu'à l'ouverture du MVP : les inscriptions à la waitlist**, ventilées par provenance.
Tout le reste (impressions, abonnés, membres Discord) n'est qu'un moyen.

La provenance est déjà captée : `public/index.html` mémorise `utm_source`, sinon le domaine référent, dès l'arrivée
du visiteur (`provenanceVisiteur`), et `api/submit-form.js` l'écrit en base. **Tout lien que nous diffusons porte donc
un `utm_source`** (convention en section 7), sans quoi l'inscription retombe en « direct » et on ne sait plus ce qui marche.

Objectif secondaire : constituer **avant le lancement** une communauté active sur Discord, qui échange déjà de
l'information, du scellé et des cartes. C'est la pré-activité de la marketplace : les premiers vendeurs et acheteurs
du MVP seront ces gens-là.

## 2. Le parcours visé

```
Recherche Google / moteur IA ──► article du blog ──┐
Post X / Instagram / Facebook ──► article ou landing ├──► formulaire waitlist ──► Discord (rôle Bêta)
Ambassadeur, vendeur Whatnot ──► lien ?utm_source= ─┘                               │
                                                                                     ▼
                     Discord : bons plans, échanges, cotes ──► contenus repris sur les réseaux ──► (boucle)
```

Deux leviers à effet durable (SEO, GEO) et deux leviers à effet immédiat (réseaux, réseau humain), reliés par Discord.

## 3. Les quatre chantiers, un fil chacun

| Chantier | Rôle | Sortie attendue | Tâche du fil |
|---|---|---|---|
| **A. Blog, SEO et GEO** | Faire venir du trafic organique qualifié et le convertir | Articles, pages hub, balisage, audit mensuel | `prompts-chantiers.md` § A |
| **B. Réseaux via Buffer** | Diversifier et améliorer les posts X, Instagram, Facebook | Semaine de brouillons Buffer, bilan hebdo | § B |
| **C. Discord** | Faire venir, faire rester, faire échanger | Structure de salons, automatisations, animation | § C |
| **D. Reach et partenariats** | Ambassadeurs, vendeurs pro, influenceurs, cold email, opérations | Programme ambassadeur, séquences, suivi | § D |

Chaque fil reste dans son couloir. Quand une décision touche un autre chantier, elle l'écrit dans le journal
(section 10) plutôt que de faire le travail de l'autre.

## 4. Chantier A : Blog, SEO et GEO

Le socle existe et tient : deux articles par semaine (mardi Pokémon / One Piece, vendredi rotation Magic, Yu-Gi-Oh!,
Lorcana, Dragon Ball, Star Wars), pages hub `tcg/[categorie]`, maillage interne exigé, FAQ balisée. Règles de
rédaction et de sources : `docs/blog-redaction.md`. On ne casse rien, on ajoute.

**SEO (Google)**
- Viser des requêtes à intention claire : « date de sortie <extension> », « prix <produit> », « cote <carte> »,
  « où acheter <coffret> », « meilleures cartes <extension> », « comment reconnaître une fausse carte ».
- Ajouter des **contenus durables** à côté de l'actu : guides (grading, conservation, contrefaçons, lexique),
  calendriers des sorties par licence mis à jour, pages « valeur des cartes de <extension> ». L'actu fait des pics,
  le durable s'accumule.
- Rafraîchir les articles qui se positionnent (`updatedDate`) plutôt que d'en écrire un doublon.
- Search Console et Bing Webmaster Tools comme sources de vérité sur les requêtes réelles.

**GEO (ChatGPT, Perplexity, Gemini, Copilot)**
- Les moteurs IA ont déjà amené des inscrits : c'est un canal à part entière.
- Répondre **dès le premier paragraphe** à la question du titre, en une ou deux phrases citables.
- Donner des **données propres** que personne d'autre n'a : la cote hebdomadaire est notre meilleur actif
  citable, à exposer en pages lisibles et datées, pas seulement en image.
- Cohérence d'entité : même nom, même description, mêmes liens `sameAs` (X, Instagram, Facebook, Discord) partout ;
  balisage `Organization` sur la landing et le blog.
- Bing compte : ChatGPT et Copilot s'appuient sur son index.
- Envisager un `llms.txt` qui décrit le site et liste les pages de référence.

**Conversion**
- Chaque article finit par un appel à la waitlist contextualisé (« Tu veux vendre tes doubles de <extension> sans
  frais cachés ? ») et propose le Discord.
- Mesurer quels articles convertissent, pas seulement lesquels sont lus.

## 5. Chantier B : Réseaux via Buffer

**Constat de Julian (4 décembre 2026)** : les visuels tiennent la route, mais les posts manquent de diversité
et de qualité. Le circuit actuel (`docs/posts-sociaux.md`) reste la base technique ; c'est la ligne éditoriale
qui change.

**Mix de licences** (validé le 15 décembre 2026, remplace le 70 / 30 Pokémon / One Piece) :

| Part | Contenu |
|---|---|
| ~45 % | Pokémon |
| ~20 % | One Piece |
| ~20 % | Autres TCG : Magic, Yu-Gi-Oh!, Lorcana, Dragon Ball, Star Wars Unlimited, et les jeunes jeux à surveiller |
| ~15 % | Transverse : culture collection, marché, entertainment (séries, films, jeux vidéo liés), coulisses |

**Banque de formats** (le jour donne le pilier, le format change d'une semaine à l'autre) :

| Famille | Formats |
|---|---|
| Info | actu flash sourcée, calendrier des sorties, « ce qui sort cette semaine », post cité (notre meilleur format X) |
| Valeur | « Ça vaut combien ? », top cotes de la semaine, avant / après d'une cote, carte sous-cotée |
| Engagement | « Tu ouvres ou tu gardes scellé ? », A ou B en commentaire, tier list à compléter, « devine la carte » à partir d'un détail, « ta pire ouverture » |
| Communauté | meilleur pull de la semaine (avec accord écrit), bon plan repéré par un membre du Discord, question du jour |
| Entertainment | humour TCG, références pop culture, anniversaires de sets, rétro |
| Coulisses | Build in Public (cartes « Set de base »), décision produit soumise au vote |

Le mix est codé dans `planEditorial` (`scripts/lib/semaine-sociale.mjs`, 16 décembre 2026) : sur deux semaines,
relais compris, 43 / 21 / 21 / 14 %. Les fichiers de semaine acceptent désormais `licence` = un autre TCG
(`magic`, `yugioh`, `lorcana`, `dragon-ball`, `star-wars`), avec sa couleur d'accent sur le visuel.

**Règles qui s'ajoutent à celles de `docs/posts-sociaux.md`**
- Jamais deux semaines de suite le même format au même créneau.
- Au moins **deux posts d'engagement par semaine** (une question qui appelle une réponse courte).
- Tout post d'engagement propose une suite : Discord ou article.
- Toujours en brouillon daté : Julian relit et programme dans Buffer.

**Contraintes connues** : plan Buffer gratuit (3 canaux, 10 posts programmés à la fois), TikTok hors périmètre
(compte personnel de Julian), pas de temps réel. Décision : on reste sur le plan gratuit. Si la nouvelle cadence
bute sur la limite de 10, chiffrer le passage à une offre payante avant de rogner le contenu.

## 6. Chantier C : Discord, la communauté avant la marketplace

Invitation publique : `discord.gg/f4eYUWK`. Les envois existants (`annonce-discord`, `publie-cote`) passent par
webhooks ; leurs règles (jamais de nouvelle tentative automatique) restent en vigueur : `docs/discord-cotes-alertes.md`.

**Structure cible** (à confronter au serveur réel avant de toucher à quoi que ce soit)

| Catégorie | Salons |
|---|---|
| Bienvenue | règles, présentations, rôles (choix des licences suivies) |
| Infos (automatisés) | annonces, nouveaux articles, cotes de la semaine, sorties de la semaine |
| Bons plans | forum « stocks en magasin » (un fil par signalement : enseigne, ville, produit, photo, heure), bons plans en ligne |
| Échanges | forum échanges de scellé, forum échanges de cartes, avis sur les échanges réalisés |
| Communauté | pulls et vitrines, discussion par licence, humour |
| Cards-Trading | coulisses, idées pour la marketplace, accès bêta |

**Faire rester les gens**
- Rôles qui valorisent : éclaireur (bons plans vérifiés), vendeur pro, ambassadeur, bêta-testeur.
- Rendez-vous fixes : cotes du vendredi, sorties du lundi, quiz ou « devine la carte » hebdomadaire.
- Le meilleur bon plan et le meilleur pull de la semaine remontent sur les réseaux (avec accord), ce qui ramène
  du monde vers le Discord.
- Lien waitlist ↔ Discord : un rôle « Bêta » pour les inscrits, avec un salon réservé.

**Échanges entre membres : encadrer dès le départ**
- Règles écrites : pas de paiement hors protection, photos datées exigées, signalement des arnaques.
- Avertissement clair que Cards-Trading n'est pas partie aux échanges avant l'ouverture de la marketplace.
- Ce que l'on observe dans ces salons (frictions, demandes, fraudes) nourrit directement le MVP.

**Automatisations** : d'abord des webhooks planifiés par GitHub Actions (le plan Vercel Hobby n'a plus de cron
libre). Un bot interactif (commandes, rôles, modération) vient plus tard, quand les webhooks ne suffisent plus,
et reste à décider avec Julian (hébergement, jeton).

## 7. Chantier D : Reach, ambassadeurs, partenariats

**Programme ambassadeur** (vendeurs Whatnot, vendeurs pro, créateurs)
- Ce qu'on offre : accès anticipé, avantage au lancement (**pas encore défini** : Julian le fixe, rien n'est promis
  avant),
  badge et rôle Discord, mise en avant sur nos réseaux.
- Ce qu'on demande : parler de Cards-Trading à leur audience avec leur lien personnel, remonter des bons plans,
  tester la bêta.
- Chaque ambassadeur a un lien `?utm_source=amb-<pseudo>` : ses inscriptions se comptent toutes seules.
  Le pseudo s'écrit en minuscules, avec seulement des lettres sans accent, des chiffres et des tirets.

**Cold email et prospection**
- Viser des professionnels (boutiques, vendeurs pro) sur une adresse professionnelle, message lié à leur activité,
  désinscription en un clic : c'est le cadre admis en France pour la prospection B2B. Pas de cold email vers des
  particuliers sans consentement.
- Validé sur le principe le 15 décembre 2026. Envoyer depuis un sous-domaine dédié, jamais depuis le domaine des emails d'inscription (protéger leur délivrabilité).
- Suivi des contacts dans un tableur privé, jamais dans le dépôt.

**Opérations et concours** : un règlement écrit à chaque concours, sans obligation d'achat ; partenaires boutiques
pour des lots ; co-lives avec des vendeurs Whatnot.

**Convention de liens suivis** (`utm_source`) :

| Canal | Valeur |
|---|---|
| X / Instagram / Facebook | `x`, `instagram`, `facebook` |
| Discord | `discord` |
| Newsletter | `newsletter` |
| Ambassadeur | `amb-<pseudo>` |
| Partenaire / opération | `part-<nom>` / `op-<nom>-<aaaamm>` |
| Cold email | `email-<campagne>` |

La provenance est nettoyée avant d'aller en base (`provenanceVisiteur` dans `public/index.html`, jumelle dans
`BlogLayout.astro`, puis `api/submit-form.js`) : passage en minuscules, puis suppression de tout caractère autre
que `a-z`, `0-9`, `.`, `-` et `:` (le `_` saute aussi), coupure à 60 caractères. `amb-Jean_Doe` devient donc `amb-jeandoe` :
toujours écrire les valeurs déjà nettoyées.

## 8. Rituels

| Quand | Quoi | Fil |
|---|---|---|
| Lundi | bilan de la semaine passée : inscriptions par provenance, posts qui ont marché | B (puis journal) |
| Mardi, vendredi | articles (routines existantes) | A |
| Samedi | semaine sociale suivante en brouillons Buffer | B |
| 1er du mois | audit SEO / GEO, articles à rafraîchir | A |
| Mensuel | point communauté Discord et ambassadeurs | C, D |

Les chiffres de ces bilans restent dans les fils ou le tableur privé, **jamais dans ce fichier**.

## 9. Règles communes à tous les fils

- Réseaux : toujours des **brouillons datés** dans Buffer. Julian relit et programme. Ne programmer ou publier
  directement que s'il le demande pour ce post précis.
- Articles : `draft: true` sur une branche `blog/*`, pull request, jamais de push sur `main`.
- Emails à des tiers, messages Discord, posts publics : jamais sans le feu vert de Julian.
- Aucun chiffre, prix, cote ou date de sortie sans source lue en entier (`docs/blog-redaction.md`).
- Ton : un collectionneur qui parle à des collectionneurs. Tutoiement, vocabulaire des fans (AR, ALT, GOLD,
  scellé, pull, display), humour bienveillant, zéro jargon marketing, aucun tiret long. On ne dénigre ni les
  joueurs, ni les boutiques, ni les autres plateformes. Ni les revendeurs : ce sont nos futurs vendeurs, et
  « scalper » n'est pas notre mot (refusé par `valider`, signalé dans un article). Des faits et des prix, sans
  prendre parti.
- Mesurer par les inscriptions par provenance, pas par les vanity metrics. Tout lien diffusé porte un `utm_source`.

## 10. Journal des décisions

Une ligne par décision, datée, avec le chantier. Le plus récent en haut.

- 2026-12-18 · B · Emails de la com réseaux : seulement quand il y a quelque chose à faire (brouillon,
  envoi refusé, post en erreur, vrai doublon, file pleine). Plus de récap quand tout est programmé.
- 2026-12-18 · B · Plan de com autonome validé en entier par Julian. Phase 1 : tâche cloud du samedi (compte
  Max), relecture automatique, programmation directe d'un post relu « ok », file tenue à 8 posts par canal,
  email récapitulatif ; interrupteur `data/social/pause`.
- 2026-12-17 · B · Décisions de Julian sur le guide de style : les visuels génériques de produits TCG
  (packshots, visuels d'annonce) sont admis, repris à leur source et crédités, jamais capturés sur le post d'un
  autre compte (licence `produit` du vivier) ; aucune posture anti-revendeurs, « scalper » banni des posts.
- 2026-12-17 · B · GIPHY admis par Julian pour les gifs de réaction sur X et Facebook (pas de société ni de chiffre
  d'affaires) ; règles dans `data/visuels/gifs.json`. Tenor reste exclu.
- 2026-12-16 · B · Feu vert permanent de Julian : pour la com (posts, réseaux, blog, landing, système de
  publication), Claude fusionne lui-même ses PR et le tient au courant. Cap fixé : un pipeline de com autonome,
  piloté par un agent orchestrateur qui s'améliore seul ; Julian valide les plans pendant la construction.
  Inspiration de style : Pokéitem, Actu Pokémon 7, Actu Gengar. Mix 45 / 20 / 20 / 15 codé.
- 2026-12-15 · tous · Stratégie validée par Julian. Le travail passe dans le projet Claude « Cards Trading »,
  un fil par chantier ; les anciennes sessions (pilotage MVP, périmètre, réseaux sociaux V2) livrent un résumé
  de reprise au coordinateur.
- 2026-12-15 · B · Mix 45 / 20 / 20 / 15 adopté (reste à coder dans `semaine-sociale.mjs`). Buffer reste en gratuit.
- 2026-12-15 · C · Webhooks GitHub Actions d'abord, bot interactif plus tard.
- 2026-12-15 · D · Cold email B2B depuis un sous-domaine dédié validé sur le principe. Avantage ambassadeur
  au lancement encore à fixer par Julian.
- 2026-12-04 · tous · Création du projet cloud « Cards-Trading marketing » et de cette stratégie, à valider par Julian.
