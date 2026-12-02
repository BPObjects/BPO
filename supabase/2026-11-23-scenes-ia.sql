-- ============================================================================
--  BPO — « DÉCRIRE UNE SCÈNE » : table public.scenes_ia
--  2026-11-23 — à coller dans SQL Editor (projet ockdepvqxjfwudthmusa).
--  À jouer AVANT de déployer la fonction scene-ia (sans la table, chaque appel
--  répondrait 500).
--
--  MODE D'EMPLOI. Coller TOUT le fichier dans une requête vide, ne rien
--  sélectionner, lancer (Run).
--    - La garde de projet (plus bas) ne protège que si tout le texte part
--      ainsi, d'un seul envoi : collé dans un autre projet, le fichier
--      s'arrête sur « Mauvais projet Supabase » sans rien créer.
--    - L'éditeur peut afficher « Potential issue detected — This query
--      includes destructive operations » : c'est attendu (le fichier retire
--      puis recrée SES deux contraintes et SA règle ; au premier passage il
--      ne retire rien). Confirmer (« Run query »).
--    - Résultat attendu : un tableau de DOUZE lignes, colonnes
--      « controle_scenes_ia » et « etat » :
--        colonnes = 16 ; contrainte scenes_ia_scene_taille et
--        contrainte scenes_ia_statut_valide = présente ; droits anon = aucun ;
--        droits authenticated = SELECT ; cinq index = présent (scenes_ia_cree,
--        scenes_ia_maj, scenes_ia_pkey, scenes_ia_user_date,
--        scenes_ia_user_maj) ; règle « scenes_ia : lecture du proprietaire »
--        = SELECT ; table scenes_ia : RLS = active.
--    - Rejouable sans dégât (if not exists / drop … if exists) : rejouer
--      RÉPARE droits, règle et contraintes, sans toucher aux lignes. Il ne retire
--      PAS ce qui aurait été ajouté à la main : une ligne de plus dans le
--      tableau (une règle, un index) est à examiner et à retirer à la main.
--
--  CE QUE FAIT LE FICHIER. Une ligne par scène composée (id = la « session »
--  tirée par le navigateur, un UUID v4 par composition, pour toute la vie du
--  panneau), écrite UNIQUEMENT par la fonction Edge scene-ia avec la clé
--  service : insertion au premier appel (mode creer — ou modifier sur une
--  session que le serveur ne connaît pas —, après contrôle du quota), mise à
--  jour aux appels suivants (appels, tours, jetons, statut, nom, dernière
--  scène). L'utilisateur ne peut que LIRE ses propres lignes : une seule
--  règle (select), et les droits d'écriture sont retirés aux rôles anon et
--  authenticated : même une règle ajoutée par erreur plus tard n'ouvrirait
--  rien en écriture.
--
--  Le quota se compte ICI, en scènes (lignes) sur 30 jours glissants, et les
--  deux gardes (appels par scène, appels par 30 jours) sur la colonne
--  appels : c'est la fonction qui lit. Les gardes de l'utilisateur lisent
--  updated_at (scènes créées OU reprises dans la fenêtre), d'où l'index
--  (user_id, updated_at desc) ; le plafond global de scènes (créées par TOUS
--  les utilisateurs sur 24 h) se lit en count(*) sur created_at, d'où l'index
--  (created_at desc) ; le plafond global d'appels somme appels sur les lignes
--  à updated_at dans les 24 h, d'où l'index (updated_at desc). Les plafonds
--  eux-mêmes sont des constantes d'index.ts. Les compteurs sont relus puis
--  écrits sans verrou par la fonction : deux mises à jour concurrentes d'une
--  même ligne peuvent se perdre l'une l'autre (accepté, le module sérialise
--  ses appels) ; la requête de coût plus bas est donc un PLANCHER.
--
--  Statuts : en_cours (appel en cours) | ok (scène livrée) | defauts
--  (réservé) | erreur (modèle, délai, refus, réponse sans scène, scène refusée
--  par le contrôle de forme, scène trop longue) | abandon (le navigateur a
--  fermé le flux ou coupé la requête). Une ligne erreur à 0 tour (rien de
--  livré) ne compte pas au quota de scènes ; elle compte dans les gardes
--  d'appels et les plafonds globaux.
--
--  Un échec d'appel AVANT le premier événement du flux ne laisse rien (rien
--  n'a été produit ni facturé) : la ligne qu'il venait de créer est
--  supprimée (par la fonction, clé service), une ligne reprise retrouve
--  appels, statut et updated_at d'avant. Seul l'abandon réel du client reste
--  compté. Après le premier événement, tout échec reste compté.
--
--  VÉRIFICATIONS ET COÛT (lecture seule, à lancer à la main, une requête à la
--  fois, recopiée SANS les deux tirets « -- » du début de chaque ligne).
--  Ne pas faire « select * » : la colonne scene pèse jusqu'à 200 000
--  caractères par ligne.
--    Les dernières scènes :
--      select id, statut, nom, appels, tours, jetons_entree, jetons_sortie, jetons_cache, jetons_cache_ecrit, modele, created_at
--        from public.scenes_ia order by created_at desc limit 10;
--    Les plafonds globaux du jour (scènes créées : 503 sature à partir de
--    MAX_SCENES_GLOBAL_24H, 30 ; appels des lignes touchées : à partir de
--    MAX_APPELS_GLOBAL_24H, 100) :
--      select count(*) as scenes_24h from public.scenes_ia where created_at > now() - interval '24 hours';
--      select coalesce(sum(appels), 0) as appels_24h from public.scenes_ia where updated_at > now() - interval '24 hours';
--    Un utilisateur sur la fenêtre, comme la fonction le compte (lignes créées
--    OU reprises ; les lignes erreur à 0 tour sortent du quota de scènes) :
--      select coalesce(sum(appels), 0) as appels_30j,
--             count(*) filter (where created_at > now() - interval '30 days'
--                              and not (statut = 'erreur' and tours = 0)) as scenes_30j
--        from public.scenes_ia where user_id = '<uuid>' and updated_at > now() - interval '30 days';
--    Coût des 30 derniers jours (fenêtre glissante ; ordre de grandeur), par
--    modèle, aux tarifs de claude-opus-5-5 : 4 $/M entrée, 20 $/M sortie,
--    0,20 $/M cache lu, 5 $/M cache écrit. C'est un PLANCHER : les lignes
--    servies par le modèle de repli sont facturées à ses propres tarifs ; les
--    compteurs sont écrits sans verrou ; une tentative refusée puis reprise
--    par le repli est facturée sans être comptée :
--      select modele, count(*) as scenes, sum(appels) as appels,
--             round((sum(jetons_entree) * 4 + sum(jetons_sortie) * 20 + sum(jetons_cache) * 0.2 + sum(jetons_cache_ecrit) * 5) / 1e6, 2) as dollars
--        from public.scenes_ia where created_at > now() - interval '30 days'
--       group by modele order by dollars desc;
--    Le coût moyen d'une scène livrée et d'un appel (pour régler les quotas) :
--      select count(*) filter (where tours > 0) as scenes_livrees, sum(appels) as appels,
--             round((sum(jetons_entree) * 4 + sum(jetons_sortie) * 20 + sum(jetons_cache) * 0.2 + sum(jetons_cache_ecrit) * 5) / 1e6
--                   / nullif(sum(appels), 0), 3) as dollars_par_appel
--        from public.scenes_ia where created_at > now() - interval '30 days';
--    Les arrêts max_tokens et les échecs avant le début du flux se comptent
--    dans les logs de la fonction (« scene-ia: flux du modèle : … »), pas ici.
--
--  RETOUR ARRIÈRE. La table ne porte que de la comptabilité et les dernières
--  scènes rendues : rien d'autre ne dépend d'elle (les scènes gardées vivent
--  chez l'utilisateur). Après avoir supprimé la fonction Edge scene-ia :
--      drop table if exists public.scenes_ia;
--      notify pgrst, 'reload schema';
-- ============================================================================

-- garde : ce fichier est celui du projet de BPO ; collé dans un autre projet, il s'arrête ici sans rien créer
do $$
begin
  if to_regclass('public.workspaces') is null then
    raise exception 'Mauvais projet Supabase : la table workspaces de BPO est absente. Rien n''a été fait.';
  end if;
end
$$;

create table if not exists public.scenes_ia (
  id                 uuid primary key,                       -- = session du client (UUID v4)
  user_id            uuid not null references auth.users(id) on delete cascade,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  statut             text not null default 'en_cours',       -- en_cours | ok | defauts | erreur | abandon
  description        text not null,
  nom                text,
  appels             int  not null default 1,                -- requêtes acceptées pour cette scène (tous modes)
  tours              int  not null default 0,                -- réponses qui ont livré une scène
  jetons_entree      int  not null default 0,
  jetons_sortie      int  not null default 0,
  jetons_cache       int  not null default 0,                -- jetons d'entrée relus depuis le cache
  jetons_cache_ecrit int  not null default 0,                -- jetons d'entrée écrits dans le cache
  modele             text,
  lang               text,
  scene              text                                    -- dernière scène livrée, JSON compact (≤ 200 000 caractères)
);

alter table public.scenes_ia drop constraint if exists scenes_ia_statut_valide;
alter table public.scenes_ia add constraint scenes_ia_statut_valide
  check (statut in ('en_cours', 'ok', 'defauts', 'erreur', 'abandon'));

-- 200 000 caractères : le même plafond que SCENE.serialisee du serveur (PROTOCOLE.md §2, dossier de travail, hors dépôt)
alter table public.scenes_ia drop constraint if exists scenes_ia_scene_taille;
alter table public.scenes_ia add constraint scenes_ia_scene_taille
  check (scene is null or length(scene) <= 200000);

create index if not exists scenes_ia_user_date on public.scenes_ia (user_id, created_at desc);
create index if not exists scenes_ia_user_maj  on public.scenes_ia (user_id, updated_at desc);
create index if not exists scenes_ia_maj       on public.scenes_ia (updated_at desc);
create index if not exists scenes_ia_cree      on public.scenes_ia (created_at desc);

-- Sécurité au niveau ligne : chacun ne voit que SES scènes ; personne n'écrit depuis le navigateur
-- (la fonction Edge écrit avec la clé service, qui ignore la RLS).
alter table public.scenes_ia enable row level security;

drop policy if exists "scenes_ia : lecture du proprietaire" on public.scenes_ia;
create policy "scenes_ia : lecture du proprietaire" on public.scenes_ia
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.scenes_ia from public, anon, authenticated;
grant select on table public.scenes_ia to authenticated;

comment on table  public.scenes_ia is
  'Scènes composées en langage naturel (« Décrire une scène ») : une scène par ligne, id = session du navigateur ; écrite par la fonction Edge scene-ia seulement ; sert au quota (scènes sur 30 jours glissants) et aux gardes (appels).';
comment on column public.scenes_ia.id                 is 'Session tirée par le navigateur (UUID v4), une par composition, pour toute la vie du panneau.';
comment on column public.scenes_ia.statut             is 'en_cours | ok | defauts | erreur | abandon';
comment on column public.scenes_ia.description        is 'Description de l''utilisateur (≤ 1 500 caractères), telle qu''envoyée au modèle.';
comment on column public.scenes_ia.nom                is 'Nom de la dernière scène livrée (champ nom de la réponse du modèle).';
comment on column public.scenes_ia.appels             is 'Requêtes acceptées pour cette scène, tous modes (creer, corriger, modifier) ; gardes MAX_APPELS_SESSION (4) par scène et MAX_APPELS_30J par 30 jours, constantes d''index.ts.';
comment on column public.scenes_ia.tours              is 'Réponses du modèle qui ont livré une scène (0 : rien de livré).';
comment on column public.scenes_ia.jetons_entree      is 'Jetons d''entrée facturés (hors cache), cumulés sur la scène.';
comment on column public.scenes_ia.jetons_sortie      is 'Jetons de sortie (réflexion comprise), cumulés sur la scène.';
comment on column public.scenes_ia.jetons_cache       is 'Jetons d''entrée relus depuis le cache, cumulés sur la scène (0,20 $/M).';
comment on column public.scenes_ia.jetons_cache_ecrit is 'Jetons d''entrée écrits dans le cache (cache_creation_input_tokens), cumulés sur la scène (5 $/M).';
comment on column public.scenes_ia.modele             is 'Modèle qui a répondu en dernier (le repli serveur peut en changer).';
comment on column public.scenes_ia.lang               is 'Langue des textes demandée par le navigateur (deux lettres).';
comment on column public.scenes_ia.scene              is 'Dernière scène livrée, JSON compact (≤ 200 000 caractères) ; null si aucune.';

-- l'API relit le schéma tout de suite
notify pgrst, 'reload schema';

-- contrôle : douze lignes attendues (voir le mode d'emploi en tête)
select 'table scenes_ia : RLS' as controle_scenes_ia,
       case when c.relrowsecurity then 'active' else 'INACTIVE' end as etat
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'scenes_ia'
union all
select 'colonnes', count(*)::text
  from information_schema.columns
  where table_schema = 'public' and table_name = 'scenes_ia'
union all
select 'règle ' || p.policyname, p.cmd
  from pg_policies p
  where p.schemaname = 'public' and p.tablename = 'scenes_ia'
union all
select 'index ' || i.indexname, 'présent'
  from pg_indexes i
  where i.schemaname = 'public' and i.tablename = 'scenes_ia'
union all
select 'contrainte ' || k.conname, 'présente'
  from pg_constraint k
  where k.conrelid = 'public.scenes_ia'::regclass and k.contype = 'c'
union all
select 'droits ' || r.role,
       coalesce(nullif(concat_ws(', ',
         case when has_table_privilege(r.role, 'public.scenes_ia', 'SELECT')     then 'SELECT' end,
         case when has_table_privilege(r.role, 'public.scenes_ia', 'INSERT')     then 'INSERT' end,
         case when has_table_privilege(r.role, 'public.scenes_ia', 'UPDATE')     then 'UPDATE' end,
         case when has_table_privilege(r.role, 'public.scenes_ia', 'DELETE')     then 'DELETE' end,
         case when has_table_privilege(r.role, 'public.scenes_ia', 'TRUNCATE')   then 'TRUNCATE' end,
         case when has_table_privilege(r.role, 'public.scenes_ia', 'REFERENCES') then 'REFERENCES' end,
         case when has_table_privilege(r.role, 'public.scenes_ia', 'TRIGGER')    then 'TRIGGER' end), ''), 'aucun')
  from (values ('anon'), ('authenticated')) as r(role)
order by 1;
