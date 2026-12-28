-- ============================================================================
--  BPO — DONNER OU RETIRER UNE NFR depuis journal.html
--  2026-12-28 — à coller dans SQL Editor, après 2026-12-28-journal-connexions.sql.
--
--  Une NFR = plan 'active' + subscription_status 'nfr', sans abonnement payant.
--  Réservé au compte propriétaire. Un abonnement payant n'est jamais touché, et
--  le propriétaire ne peut pas se retirer sa propre NFR. Après un retrait, le
--  compte retrouve son essai (en cours ou terminé selon sa date).
-- ============================================================================

-- Le journal renvoie aussi le statut (nfr, active…)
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
               to_jsonb(p) ->> 'ref_source' as origine, p.subscription_status as statut
        from public.connexions c
        join auth.users a on a.id = c.user_id
        left join public.profiles p on p.id = c.user_id
        where c.vu_a >= depuis order by c.vu_a desc limit 3000) v), '[]'::jsonb),
    'comptes', coalesce((select jsonb_agg(k) from (
        select a.id as qui, a.email, nullif(p.full_name, '') as nom, p.plan, p.trial_ends_at as fin_essai,
               a.created_at as cree_le,
               greatest(a.last_sign_in_at, (select max(c.vu_a) from public.connexions c where c.user_id = a.id)) as vu_a,
               to_jsonb(p) ->> 'ref_source' as origine, p.subscription_status as statut
        from auth.users a left join public.profiles p on p.id = a.id
        where coalesce(a.email, '') <> ''
        order by 7 desc nulls last limit 2000) k), '[]'::jsonb));
end; $$;

create or replace function public.attribuer_nfr(p_compte uuid, p_nfr boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare pl text; st text;
begin
  if not exists (select 1 from auth.users a where a.id = auth.uid()
                 and lower(a.email) = 'al@architecture-al.com' and a.email_confirmed_at is not null) then
    raise exception 'acces reserve' using errcode = '42501';
  end if;
  if p_nfr is null then raise exception 'choix manquant' using errcode = '22004'; end if;
  select p.plan, coalesce(p.subscription_status, '') into pl, st
  from public.profiles p join auth.users a on a.id = p.id
  where p.id = p_compte and coalesce(a.email, '') <> '' for update of p;
  if not found then return 'inconnu'; end if;
  if p_nfr then
    if st = 'nfr' and pl = 'active' then return 'nfr'; end if;
    if pl = 'active' then return 'payant'; end if;
    update public.profiles set plan = 'active', subscription_status = 'nfr' where id = p_compte;
    return 'nfr';
  end if;
  if st <> 'nfr' then return case when pl = 'active' then 'payant' else 'sans' end; end if;
  if p_compte = auth.uid() then return 'proprietaire'; end if;
  update public.profiles set plan = 'trial', subscription_status = null where id = p_compte;
  return 'sans';
end; $$;
revoke all on function public.attribuer_nfr(uuid, boolean) from public, anon;
grant execute on function public.attribuer_nfr(uuid, boolean) to authenticated;
