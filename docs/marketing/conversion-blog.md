# Convertir les lecteurs du blog en inscrits (V1, décembre 2026)

Proposition de la branche `claude/project-thread-eu4p10`, à valider par Julian avant toute pull request.
Les hypothèses sont marquées **[H]** : à confirmer ou corriger.

## 1. Un appel à la waitlist par type d'article (fait dans cette branche)

`scripts/lib/appel-waitlist.mjs` classe chaque article d'après sa catégorie et ses tags (le slug en dernier recours)
et choisit l'encart de fin d'article. Le frontmatter `appel:` force le type si le classement se trompe.

| Type | Lecteur | Titre de l'encart | Articles actuels |
|---|---|---|---|
| `valeur` | se demande ce que vaut sa carte | « Une carte {jeu} qui a pris de la valeur ? Vendez-la en un scan » + lien vers la cote (Pokémon seulement) | 11 |
| `sortie` | attend une extension | « Revendez vos doubles {jeu} dès l'ouverture » | 15 |
| `joueur` | construit un deck | « Il vous manque une carte {jeu} pour votre deck ? » | 7 |
| `debutant` | découvre le jeu | « Vos premières cartes, sans mauvaise surprise » | 2 |
| `general` | autre | l'encart actuel, inchangé | 0 |

- Aucune promesse nouvelle : seulement scan, paiement bloqué jusqu'à réception, 0 % pendant la bêta (déjà sur la landing). Un test l'impose.
- **[H]** L'ordre valeur > joueur > sortie : la question d'argent convertit le mieux vers une marketplace.
- **[H]** Mesure : chaque encart porte `data-appel`. Pour savoir lequel convertit, il faudrait enregistrer ce type avec
  l'inscription (comme `ct_source`), ce qui touche `api/submit-form.js` et `beta_submissions` : chantier séparé, non fait.
- Pas encore fait : un second encart discret en haut des articles `valeur` et `sortie`.

## 2. La cote hebdo en pages lisibles (fait dans cette branche)

- `/cotes/` : dernier podium en tableau, phrase d'ouverture citable, archive de toutes les semaines, méthode.
- `/cotes/pokemon/<date>-<japon|international>/` : une page par podium publié, datée, avec navigation entre semaines.
- Balisage `Dataset` (schema.org), entrée dans `llms.txt` et le sitemap, lien « Cotes » dans l'en-tête (masqué sur mobile).
- Rien n'est recalculé : les pages lisent `data/cotes/podiums-hebdo.json` tel qu'archivé par `cote-hebdo.yml`.
- **[H]** Les commits du relevé portent `[skip ci]` : si Vercel ne redéploie pas sur ces commits, la page se met à jour
  au déploiement suivant (au plus tard le prochain article). À vérifier sur le premier jeudi après fusion.
- **[H]** Les vignettes de cartes viennent de `assets.tcgdex.net` (non vérifiable depuis le conteneur).
- Suite possible : pages One Piece à partir de `data/cotes/one-piece.json` (historique par carte, mais relevés irréguliers
  par carte : demande des garde-fous avant publication).

## 3. Contenus durables (proposition, rien d'écrit)

À rédiger par le circuit habituel (`docs/blog-redaction.md`, branche `blog/*`, `draft: true`), un par semaine en plus de l'actu.

| Contenu | Requêtes visées | Encart | Mise à jour |
|---|---|---|---|
| Calendrier des sorties One Piece 2027 | « date de sortie OP19 », « calendrier one piece card game » | sortie | à chaque annonce (`updatedDate`) |
| Calendrier des sorties Pokémon 2027 | « prochaine extension pokémon », « sortie poings fluides » | sortie | idem |
| Reconnaître une fausse carte Pokémon | « fausse carte pokémon », « contrefaçon » | debutant | semestrielle |
| Conserver ses cartes (sleeves, toploaders, classeurs) | « protéger cartes pokémon » | debutant | annuelle |
| Le grading expliqué (PSA, CGC, PCA) | « faire grader une carte », « PSA France » | valeur | annuelle |
| Lexique TCG (SAR, AA, scellé, single, pull…) | « que veut dire SAR » | debutant | au fil de l'eau |
| Combien vaut ma carte Pokémon ? | « combien vaut ma carte pokémon » | valeur | renvoie vers `/cotes/` |

- **[H]** Les calendriers vivent comme articles avec `updatedDate`, plutôt que comme pages de code : même circuit, même FAQ.
- Les chiffres (dates, prix) suivent la règle du dépôt : sourcés, jamais inventés.
