-- ============================================================================
--  BPO — DONNER UNE NFR PAR EMAIL depuis journal.html
--  2026-12-30 — à coller dans SQL Editor, après 2026-12-28-nfr.sql. Rejouable.
--
--  Compte déjà créé et adresse confirmée : la NFR est donnée tout de suite.
--  Sinon l'adresse est gardée en attente, et la NFR s'active toute seule quand
--  la personne CONFIRME cette adresse. Aucun email n'est envoyé.
--  Réservé au compte propriétaire ; un abonnement payant n'est jamais touché.
-- ============================================================================

do $$ begin
  if to_regprocedure('public.attribuer_nfr(uuid,boolean)') is null then
    raise exception 'Collez d''abord 2026-12-28-journal-connexions.sql puis 2026-12-28-nfr.sql.';
  end if;
end $$;

create table if not exists public.invitations_nfr (
  email   text primary key check (email = lower(email)),
  nom     text,
  cree_le timestamptz not null default now()
);
alter table public.invitations_nfr enable row level security;   -- aucune politique : tout est refusé
revoke all on public.invitations_nfr from public, anon, authenticated;

-- Adresse CONFIRMÉE du propriétaire, vérifiée en base ; appelée par les fonctions ci-dessous
create or replace function public.exige_proprietaire()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from auth.users a where a.id = auth.uid()
                 and lower(a.email) = 'al@architecture-al.com' and a.email_confirmed_at is not null) then
    raise exception 'acces reserve' using errcode = '42501';
  end if;
end; $$;
revoke all on function public.exige_proprietaire() from public, anon, authenticated;

-- Réponses : 'nfr' (donnée), 'attente' (pas encore de compte confirmé), 'payant', 'email' (adresse invalide)
create or replace function public.inviter_nfr(p_email text, p_nom text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare m text := lower(btrim(coalesce(p_email, ''))); n text := nullif(left(btrim(coalesce(p_nom, '')), 120), ''); u uuid; r text;
begin
  perform public.exige_proprietaire();
  if length(m) > 254 or m !~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+[.][^[:space:]@,;<>.]+$' then return 'email'; end if;
  select a.id into u from auth.users a join public.profiles p on p.id = a.id
  where lower(a.email) = m and a.email_confirmed_at is not null order by a.created_at limit 1;
  if u is not null then
    r := public.attribuer_nfr(u, true);
    if r = 'nfr' and n is not null then
      update public.profiles set full_name = n where id = u and coalesce(btrim(full_name), '') = '';
    end if;
    delete from public.invitations_nfr i where i.email = m;
    return r;
  end if;
  insert into public.invitations_nfr as i (email, nom) values (m, n)
  on conflict (email) do update set nom = coalesce(excluded.nom, i.nom);
  return 'attente';
end; $$;
revoke all on function public.inviter_nfr(text, text) from public, anon;
grant execute on function public.inviter_nfr(text, text) to authenticated;

create or replace function public.lire_invitations_nfr()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exige_proprietaire();
  return coalesce((select jsonb_agg(jsonb_build_object('email', i.email, 'nom', i.nom, 'cree_le', i.cree_le) order by i.cree_le desc)
                   from public.invitations_nfr i), '[]'::jsonb);
end; $$;
revoke all on function public.lire_invitations_nfr() from public, anon;
grant execute on function public.lire_invitations_nfr() to authenticated;

create or replace function public.annuler_invitation_nfr(p_email text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform public.exige_proprietaire();
  delete from public.invitations_nfr i where i.email = lower(btrim(p_email));
  return found;
end; $$;
revoke all on function public.annuler_invitation_nfr(text) from public, anon;
grant execute on function public.annuler_invitation_nfr(text) to authenticated;

-- À la confirmation de l'adresse. Une erreur ici ne doit JAMAIS bloquer une inscription.
create or replace function public.appliquer_invitation_nfr()
returns trigger language plpgsql security definer set search_path = '' as $$
declare inv public.invitations_nfr;
begin
  select * into inv from public.invitations_nfr i where i.email = lower(new.email) for update;
  if not found then return new; end if;
  update public.profiles p set
    subscription_status = case when p.plan = 'active' then p.subscription_status else 'nfr' end,
    plan = 'active',
    full_name = case when coalesce(btrim(p.full_name), '') = '' then coalesce(inv.nom, p.full_name) else p.full_name end
  where p.id = new.id;
  if found then delete from public.invitations_nfr i where i.email = inv.email; end if;
  return new;
exception when others then
  raise warning 'appliquer_invitation_nfr : %', sqlerrm;
  return new;
end; $$;
revoke all on function public.appliquer_invitation_nfr() from public, anon, authenticated;

-- Le nom compte : à égalité, Postgres suit l'ordre alphabétique, donc après on_auth_user_created (qui crée le profil).
drop trigger if exists on_auth_user_nfr on auth.users;
create trigger on_auth_user_nfr
  after insert or update of email, email_confirmed_at on auth.users
  for each row when (new.email_confirmed_at is not null and new.email is not null)
  execute function public.appliquer_invitation_nfr();
