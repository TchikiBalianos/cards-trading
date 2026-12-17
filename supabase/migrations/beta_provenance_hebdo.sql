-- Inscriptions par provenance, pour le bilan hebdomadaire de /api/keep-alive.
--
-- Semaine close du lundi au dimanche, à l'heure de Paris : appelée un lundi,
-- elle compte la semaine qui vient de finir, la semaine d'avant, et le cumul
-- jusqu'à la fin de la semaine close. Les inscriptions de test sont exclues
-- (email @example.com, nom TEST, source « verif-manuelle »).
--
-- Renvoie par exemple :
--   {"debut": "2026-03-02", "fin": "2026-03-08",   (valeurs fictives)
--    "lignes": [{"canal": "Moteurs de recherche", "source": "exemple-moteur.test",
--                "semaine": 3, "semaine_precedente": 1, "cumul": 9}, ...]}
--
-- SECURITY DEFINER. Accordée d'abord à anon comme beta_stats(), puis réservée
-- à service_role par stats_reservees_service_role.sql. Elle ne renvoie que des
-- comptes agrégés par domaine d'origine, jamais une ligne ni une donnée personnelle.
--
-- Fonction SÉPARÉE de beta_stats(), qui sert au ping anti-pause : on n'y touche pas.
--
-- Pour annuler : drop function public.beta_provenance_hebdo();

create or replace function public.beta_provenance_hebdo()
returns json
language sql
stable
security definer
set search_path to 'public'
as $function$
  with bornes as (
    select date_trunc('week', now() at time zone 'Europe/Paris') - interval '7 days' as debut,
           date_trunc('week', now() at time zone 'Europe/Paris')                    as fin
  ),
  inscrits as (
    select s.submitted_at at time zone 'Europe/Paris' as quand,
           coalesce(nullif(s.source, ''), 'avant-suivi') as source
    from beta_submissions s
    where coalesce(s.email, '') not ilike '%@example.com'
      and upper(coalesce(s.nom, '')) <> 'TEST'
      and coalesce(s.source, '') <> 'verif-manuelle'
  ),
  classes as (
    select quand, source,
      case
        when source = 'avant-suivi' then 'Avant le suivi'
        when source = 'direct'      then 'Direct'
        when source ~ '(google|bing|duckduckgo|qwant|ecosia|yahoo|brave)' then 'Moteurs de recherche'
        when source ~ '(chatgpt|openai|perplexity|claude|gemini|copilot|mistral)' then 'Assistants IA'
        when source ~ '(^t\.co$|x\.com|twitter|instagram|tiktok|facebook|discord|reddit|youtube|threads|bsky|whatnot)' then 'Réseaux sociaux'
        else 'Autres sites'
      end as canal
    from inscrits
  ),
  lignes as (
    select c.canal,
           c.source,
           count(*) filter (where c.quand >= b.debut and c.quand < b.fin)                       as semaine,
           count(*) filter (where c.quand >= b.debut - interval '7 days' and c.quand < b.debut) as semaine_precedente,
           count(*) filter (where c.quand < b.fin)                                               as cumul
    from classes c cross join bornes b
    group by c.canal, c.source
  )
  select json_build_object(
    'debut', to_char((select debut from bornes), 'YYYY-MM-DD'),
    'fin',   to_char((select fin from bornes) - interval '1 day', 'YYYY-MM-DD'),
    'lignes', coalesce(
      (select json_agg(l order by l.semaine desc, l.cumul desc, l.source) from lignes l where l.cumul > 0),
      '[]'::json)
  )
$function$;

revoke all on function public.beta_provenance_hebdo() from public;
grant execute on function public.beta_provenance_hebdo() to anon, authenticated, service_role;
