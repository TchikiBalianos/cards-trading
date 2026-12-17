-- Fonctions de comptage réservées à service_role.
--
-- beta_stats(), beta_stats_mois_precedent() et beta_provenance_hebdo() sont
-- SECURITY DEFINER. Exécutables par anon, elles livraient les chiffres
-- d'inscription à quiconque avait la clé anon (publique par nature). Décision
-- du 17/12/2026 : seul /api/keep-alive les appelle, avec la clé service_role
-- (variable Vercel SUPABASE_SERVICE_ROLE_KEY, jamais côté client).
--
-- ⚠️ À appliquer SEULEMENT après avoir vérifié en production que keep-alive
-- tourne avec la clé service_role (log « clé service_role », ?bilan=1 reçu).
-- Sinon le ping anti-pause échoue et l'alerte part chaque jour.
--
-- Pour annuler : grant execute on function ... to anon, authenticated;

revoke execute on function public.beta_stats()                from public, anon, authenticated;
revoke execute on function public.beta_stats_mois_precedent() from public, anon, authenticated;
revoke execute on function public.beta_provenance_hebdo()     from public, anon, authenticated;

grant execute on function public.beta_stats()                to service_role;
grant execute on function public.beta_stats_mois_precedent() to service_role;
grant execute on function public.beta_provenance_hebdo()     to service_role;
