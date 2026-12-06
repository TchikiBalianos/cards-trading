# Leçons du projet

- Peser un texte X avec `poidsX` (`scripts/lib/brouillons.mjs`) : la puce `•`, `…`, `€` et les emoji comptent 2. L'ancien décompte ne doublait que les emoji et Buffer a refusé un post validé à 279 (282 réels), corrigé par la PR n° 23.
- Le formateur « une phrase par ligne » (`unePhraseParLigne`) prenait l'initiale de « Monkey D. Luffy » pour une fin de phrase : le texte Buffer devenait « Monkey D.⏎Luffy » et `buffer-file-hebdo` laissait les 3 posts du 1er décembre 2026 en brouillon. Une majuscule seule ou un titre abrégé (« Dr. ») suivi d'un nom ne coupe plus ; relire dans Buffer le texte d'un brouillon avant de le programmer.
- FAQ d'un article : chaque question est un titre `###` sous `## Questions fréquentes`, 3 au minimum. Des questions en gras ne comptent pas : `publie-articles.yml` refuse l'article (« FAQ trop courte (0 question(s) ») et échoue chaque jour. C'est ce qui a laissé « poings-fluides » en brouillon après sa fusion du 5 décembre 2026 (PR n° 31).
