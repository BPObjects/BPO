-- BPO — « Version photo » : comptes admis, comptabilité, plafonds. À jouer AVANT de déployer la fonction photo-ia.
-- Coller TOUT le fichier dans SQL Editor. Rejouable sans dégât. Il n'admet encore personne : voir la dernière section.
do $$ begin
  if to_regclass('public.workspaces') is null then raise exception 'Mauvais projet Supabase : rien n''a été fait.'; end if;
end $$;

create table if not exists public.photos_ia_comptes (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  par_jour  int not null default 10 check (par_jour  between 0 and 100),
  par_mois  int not null default 60 check (par_mois  between 0 and 1000)
);
create table if not exists public.photos_ia (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  statut     text not null default 'en_cours' check (statut in ('en_cours','ok','vide','erreur','non_facture')),
  secondes   int
);
create index if not exists photos_ia_user_date on public.photos_ia (user_id, created_at desc);

-- aucune règle : rien n'est lisible ni modifiable depuis le navigateur ; seule la fonction Edge (clé service) y touche
alter table public.photos_ia_comptes enable row level security;
alter table public.photos_ia         enable row level security;
revoke all on public.photos_ia_comptes, public.photos_ia from public, anon, authenticated;
grant select, insert, update on public.photos_ia to service_role;
grant select on public.photos_ia_comptes to service_role;

-- réserve une image : compte admis, plafonds sur 24 heures et 30 jours, écriture ; le verrou empêche deux envois de passer ensemble
create or replace function public.photo_ia_reserver(p_user uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.photos_ia_comptes; j int; m int; n uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 30122026));
  select * into c from public.photos_ia_comptes where user_id = p_user;
  if not found then return jsonb_build_object('ok', false, 'motif', 'reserve'); end if;
  select count(*) filter (where created_at > now() - interval '24 hours'), count(*) into j, m
    from public.photos_ia
    where user_id = p_user and statut <> 'non_facture' and created_at > now() - interval '30 days';
  if j >= c.par_jour or m >= c.par_mois then return jsonb_build_object('ok', false, 'motif', 'plafond'); end if;
  insert into public.photos_ia (user_id) values (p_user) returning id into n;
  return jsonb_build_object('ok', true, 'id', n, 'reste', least(c.par_jour - j, c.par_mois - m) - 1);
end; $$;
revoke all on function public.photo_ia_reserver(uuid) from public, anon, authenticated;
grant execute on function public.photo_ia_reserver(uuid) to service_role;
notify pgrst, 'reload schema';

-- ADMETTRE UN COMPTE (à la main, adresse exacte du compte) :
--   insert into public.photos_ia_comptes (user_id)
--   select id from auth.users where lower(email) = lower('ADRESSE') and email_confirmed_at is not null
--   on conflict do nothing;
-- RETOUR ARRIÈRE, après avoir supprimé la fonction Edge :
--   drop function public.photo_ia_reserver(uuid); drop table public.photos_ia, public.photos_ia_comptes;
