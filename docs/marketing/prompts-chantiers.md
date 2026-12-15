# Tâches des fils de chantier

*Une tâche par fil du projet Claude « Cards Trading ». Le coordinateur ouvre le fil avec ce texte, éventuellement
complété par le résumé de reprise d'une ancienne session. Chaque fil travaille sur le dépôt
`TchikiBalianos/cards-trading` et suit les règles communes de `strategie.md` (section 9).*

Ordre conseillé : **B** d'abord (c'est lui qui alimente les posts de chaque semaine), puis **A**, **C**, **D**.

⚠️ Trois routines tournent aujourd'hui en tâches Desktop sur l'ordi de Julian : `social-cards-trading-semaine`,
`blog-cards-trading-article-hebdo` et `blog-cards-trading-article-secondaire`. Leur passage en tâches planifiées
cloud est prévu dans les prompts A et B. **Désactiver la tâche Desktop le jour où la tâche cloud prend le relais**,
sans quoi tout part en double.

---

## A. Blog, SEO et GEO

```
Chantier A : Blog, SEO et GEO de cards-trading.com.

Lis d'abord docs/marketing/strategie.md, docs/blog-redaction.md, docs/blog-publication.md
et docs/plans/2026-09-08-seo-volume-maillage-hubs.md.

Objectif : faire venir du trafic organique (Google et moteurs IA) et le convertir en inscriptions
waitlist. Le rythme actuel des articles (mardi et vendredi) est bon : on garde, on améliore.

Dans cette première session :
1. Audit SEO et GEO de l'existant : landing, blog, pages hub tcg/[categorie], balisage
   (Organization, Article, FAQ), sitemap, robots.txt, maillage, appels à l'inscription en fin
   d'article. Classe les problèmes par impact sur les inscriptions.
2. Propose une liste de 10 contenus durables (guides, calendriers, pages de valeur) à intention
   de recherche claire, avec la requête visée pour chacun.
3. Propose un plan GEO concret : premiers paragraphes citables, exposition de la cote hebdo en
   page lisible, cohérence d'entité, llms.txt, Bing Webmaster Tools.
4. Les routines de rédaction tournent en tâches Desktop sur mon ordi : je vais te coller leurs
   consignes. Prépare leur équivalent en tâches planifiées cloud (mêmes jours, mêmes règles,
   draft: true sur branche blog/*), sans les activer avant mon feu vert.

Ne modifie rien sur main. Livre l'audit et les propositions, puis on décide ensemble.
```

---

## B. Réseaux sociaux via Buffer

```
Chantier B : posts X, Instagram et Facebook de Cards-Trading via Buffer.

Lis d'abord docs/marketing/strategie.md (section 5), docs/posts-sociaux.md et
.claude/rules/buffer-api.md, puis regarde data/social/ (les dernières semaines) pour voir ce
qu'on poste aujourd'hui.

Constat : les visuels tiennent la route, mais les posts ne sont pas fous. Je veux beaucoup plus
de diversité (news, actu de tous les TCG, entertainment, posts qui appellent l'engagement,
communauté) et une meilleure qualité d'écriture.

Dans cette première session :
1. Diagnostic : avec le connecteur Buffer, sors les statistiques des 60 derniers jours par réseau
   et dis-moi quels formats ont marché et lesquels non. Les chiffres restent dans le fil,
   jamais dans le dépôt.
2. Propose une grille éditoriale renouvelée : mix de licences, banque de formats, rotation pour ne
   jamais répéter le même format deux semaines de suite, au moins deux posts d'engagement par semaine.
   Le mix 45 / 20 / 20 / 15 est validé : modifie scripts/lib/semaine-sociale.mjs, ses tests et
   docs/posts-sociaux.md pour l'appliquer, sur une branche avec pull request.
3. Vérifie quelles semaines ont déjà des brouillons dans Buffer et un fichier dans data/social/
   (la semaine du 14 décembre 2026 n'en avait pas au 15 décembre), puis écris la prochaine semaine
   à venir avec cette grille : textes X, Instagram et Facebook,
   sources pour tout chiffre, type de visuel. Montre-la-moi avant de créer quoi que ce soit.
4. Une fois validée : brouillons datés dans Buffer (jamais programmés), via le circuit existant
   (data/social/<lundi>.json puis brouillons-sociaux.yml) ou directement par le connecteur pour
   les posts sans visuel généré. Explique-moi lequel tu choisis et pourquoi.
5. La routine du samedi tourne en tâche Desktop sur mon ordi : je vais te coller ses consignes.
   Prépare son équivalent en tâche planifiée cloud, sans l'activer avant mon feu vert.

On reste sur le plan Buffer gratuit (10 posts programmés au plus) : préviens-moi si la cadence bute dessus.
```

---

## C. Discord

```
Chantier C : le Discord de Cards-Trading (discord.gg/f4eYUWK).

Lis d'abord docs/marketing/strategie.md (section 6) et docs/discord-cotes-alertes.md, et
regarde scripts/annonce-discord.mjs, scripts/publie-cote.mjs et scripts/lib/discord.mjs pour
voir ce qui est déjà automatisé.

Objectif : faire venir les gens sur le Discord, les faire rester, et faire vivre une pré-activité
de marketplace avant le MVP : réseau collaboratif de bons plans (stocks en magasin physique,
ruptures, réassorts), échanges de scellé et de cartes entre membres, infos TCG automatisées.

Dans cette première session :
1. Pose-moi les questions nécessaires sur le serveur actuel (salons, rôles, bots, nombre de
   modérateurs) : tu ne le vois pas d'ici.
2. Propose la structure cible : catégories, salons (forums pour bons plans et échanges), rôles,
   règles écrites des échanges entre membres (sécurité, arnaques, responsabilité), parcours
   d'arrivée d'un nouveau membre, lien avec la waitlist (rôle Bêta).
3. Liste les automatisations possibles, de la plus simple (webhooks planifiés par GitHub Actions :
   sorties de la semaine, quiz, récap des meilleurs bons plans) à la plus lourde (bot interactif),
   avec pour chacune l'effort, l'hébergement et les secrets nécessaires.
4. Propose un calendrier d'animation hebdomadaire et la boucle Discord vers réseaux sociaux.

Rappel : jamais de nouvelle tentative automatique d'un envoi Discord, jamais de message posté
sans mon feu vert.
```

---

## D. Reach, ambassadeurs et partenariats

```
Chantier D : reach, ambassadeurs, influenceurs, cold email et opérations de Cards-Trading.

Lis d'abord docs/marketing/strategie.md (section 7).

Contexte : j'ai dans mes contacts beaucoup de vendeurs Whatnot et de vendeurs pro. Je veux les
rassembler comme ambassadeurs, recruter des influenceurs TCG, et lancer des opérations
(concours, partenariats boutiques, co-lives) qui ramènent des inscriptions waitlist et des
membres Discord.

Dans cette première session :
1. Conçois le programme ambassadeur : profils visés, ce qu'on offre (propose, je tranche, rien
   n'est promis sans moi), ce qu'on demande, lien suivi ?utm_source=amb-<pseudo>, rôle Discord.
2. Crée sur mon Google Drive un tableur privé de suivi (contacts, statut, lien, inscriptions
   apportées). Aucune donnée de contact ne va dans le dépôt, qui est public.
3. Rédige les messages d'approche : vendeur Whatnot, vendeur pro, boutique, influenceur, en DM
   et en email, courts, au tutoiement quand ça s'y prête.
4. Cadre le cold email : cibles B2B seulement, conformité (désinscription, intérêt
   professionnel), envoi depuis un sous-domaine dédié pour protéger les emails d'inscription,
   outil (Resend ou autre) et séquence.
5. Propose trois opérations pour le premier trimestre 2027, avec leur règlement si concours.

Aucun email ni message ne part sans mon feu vert.
```
