-- ============================================================================
--  BPO — JOURNAL DES CONNEXIONS (page journal.html)
--  2026-12-28 — à coller dans SQL Editor. Rejouable sans risque.
--
--  Une ligne par visite de l'atelier (compte ou essai libre). Une visite = au
--  plus une ligne par personne et par demi-heure. Ni adresse IP, ni position.
--  Conservation : 12 mois, purge automatique.
--  La table n'est lisible par PERSONNE depuis le navigateur : on y écrit par
--  noter_visite(), et seul le compte propriétaire lit par journal_connexions().
-- ============================================================================

create table if not exists public.connexions (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references auth.users(id) on delete cascade,
  vu_a     timestamptz not null default now(),
  appareil text,
  langue   text
);
create index if not exists connexions_vu_a on public.connexions (vu_a desc);
create index if not exists connexions_user on public.connexions (user_id, vu_a desc);

alter table public.connexions enable row level security;   -- aucune politique : tout est refusé
revoke all on public.connexions from public, anon, authenticated;

-- Appelée par bpo-auth.js à l'ouverture de l'atelier
create or replace function public.noter_visite(p_appareil text default null, p_langue text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text, 28122026));
  if exists (select 1 from public.connexions c
             where c.user_id = u and c.vu_a > now() - interval '30 minutes') then return; end if;
  insert into public.connexions (user_id, appareil, langue)
  values (u, left(p_appareil, 40), left(p_langue, 5));
  delete from public.connexions c where c.vu_a < now() - interval '12 months';
end; $$;
revoke all on function public.noter_visite(text, text) from public, anon;
grant execute on function public.noter_visite(text, text) to authenticated;

-- Lecture réservée au propriétaire (adresse CONFIRMÉE, vérifiée en base)
create or replace function public.journal_connexions(p_jours int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare depuis timestamptz := now() - make_interval(days => least(greatest(coalesce(p_jours, 30), 1), 366));
begin
  if not exists (select 1 from auth.users a where a.id = auth.uid()
                 and lower(a.email) = 'al@architecture-al.com' and a.email_confirmed_at is not null) then
    raise exception 'acces reserve' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'visites', coalesce((select jsonb_agg(v) from (
        select c.vu_a, c.user_id as qui, c.appareil, c.langue, a.email,
               nullif(p.full_name, '') as nom, p.plan, p.trial_ends_at as fin_essai,
               to_jsonb(p) ->> 'ref_source' as origine
        from public.connexions c
        join auth.users a on a.id = c.user_id
        left join public.profiles p on p.id = c.user_id
        where c.vu_a >= depuis order by c.vu_a desc limit 3000) v), '[]'::jsonb),
    'comptes', coalesce((select jsonb_agg(k) from (
        select a.id as qui, a.email, nullif(p.full_name, '') as nom, p.plan, p.trial_ends_at as fin_essai,
               a.created_at as cree_le,
               greatest(a.last_sign_in_at, (select max(c.vu_a) from public.connexions c where c.user_id = a.id)) as vu_a,
               to_jsonb(p) ->> 'ref_source' as origine
        from auth.users a left join public.profiles p on p.id = a.id
        where coalesce(a.email, '') <> ''
        order by 7 desc nulls last limit 2000) k), '[]'::jsonb));
end; $$;
revoke all on function public.journal_connexions(int) from public, anon;
grant execute on function public.journal_connexions(int) to authenticated;
