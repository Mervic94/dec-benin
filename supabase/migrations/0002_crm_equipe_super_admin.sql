-- ============================================================================
-- DEC — Migration 0002 : CRM devis + ÉQUIPE (super_admin / admin / staff)
-- ----------------------------------------------------------------------------
-- Projet Supabase : meuqxorqaolhxaxzbxbt
-- Suite de 0001_quote_requests.sql (table quote_requests déjà créée en ligne).
--
-- CE QUE FAIT CETTE MIGRATION :
--   1. Ajoute le rôle « super_admin » (réservé aux 2 comptes fondateurs DEC)
--   2. Recrée TOUTES les politiques RLS manquantes ou incomplètes
--      (au 14/12/2026, la table en ligne n'acceptait aucune insertion :
--       erreur 42501 — les politiques de 0001 n'avaient jamais été créées)
--   3. Protège la table profiles : impossible de changer un rôle ou de
--      supprimer un compte sans être super_admin (anti-escalade de privilèges)
--   4. Prépare le seed des 2 super admins : melvicsotch@gmail.com et
--      demenagementexpresscotonou@gmail.com
--
-- IDEMPOTENTE : peut être exécutée plusieurs fois sans erreur ni doublon.
-- À exécuter : Supabase → SQL Editor → New query → coller TOUT → Run.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. RÔLES : client / staff / admin / super_admin
--    super_admin = comptes fondateurs DEC : contrôle TOTAL des autres profils
--    (création, changement de rôle, réinitialisation de mot de passe,
--     suppression) via le panneau « Équipe » du CRM (crm.html).
-- ----------------------------------------------------------------------------

do $$
declare
  c text;
begin
  -- supprimer l'ancienne contrainte de rôle, quel que soit son nom
  select conname into c
  from pg_constraint
  where conrelid = 'public.profiles'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%role%';
  if c is not null then
    execute format('alter table public.profiles drop constraint %I', c);
  end if;
exception when undefined_table then null;
end $$;

do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_role_check'
  ) then
    alter table public.profiles
      add constraint profiles_role_check
      check (role in ('client', 'staff', 'admin', 'super_admin'));
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 2. FONCTIONS D'AIDE (security definer = pas de récursion RLS)
-- ----------------------------------------------------------------------------

-- rôle d'un compte donné
create or replace function public.role_of(uid uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select p.role from public.profiles p where p.id = uid;
$$;

-- true si le compte courant fait partie de l'équipe DEC
-- (staff, admin ou super_admin) — accès aux devis
create or replace function public.is_team()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('staff', 'admin', 'super_admin')
  );
$$;

-- true si admin OU super_admin
create or replace function public.is_admin_plus()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin', 'super_admin')
  );
$$;

-- true si le compte courant est un super admin (fondateur DEC)
create or replace function public.is_super_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'super_admin'
  );
$$;

-- compatibilité : ancien nom conservé (0001)
create or replace function public.is_staff_or_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_team();
$$;

-- ----------------------------------------------------------------------------
-- 3. PROTECTION ANTI-ESCALADE sur profiles
--    · un compte non super_admin ne peut JAMAIS changer un rôle
--      (ni même le sien) — déclencheur, donc incontournable ;
--    · les appels service_role (Edge Functions) passent : auth.uid() est
--      alors nul et le déclencheur ne bloque pas.
-- ----------------------------------------------------------------------------

create or replace function public.protect_profiles()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- rôle figé sauf pour un super admin (ou le service_role interne)
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.is_super_admin() then
    raise exception 'DEC : seul un super admin peut changer un role.';
  end if;
  -- id toujours figé
  if new.id is distinct from old.id then
    raise exception 'DEC : l''identifiant d''un profil est immuable.';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profiles();

-- ----------------------------------------------------------------------------
-- 4. NOUVEAU COMPTE AUTH → profil automatique (rôle « client » par défaut)
-- ----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 5. POLICIES RLS — on repart d'une page blanche (suppression de TOUTES
--    les politiques existantes sur ces deux tables) puis recréation.
-- ----------------------------------------------------------------------------

alter table public.profiles       enable row level security;
alter table public.quote_requests enable row level security;

do $$
declare r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('quote_requests', 'profiles')
  loop
    execute format('drop policy if exists %I on %I.%I',
                   r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- ===== quote_requests =====
-- Insertion : ouverte aux visiteurs (formulaire du site) et à l'équipe.
-- La garde anti-spam (déclencheur qr_guard) limite à 5 demandes/heure/IP.
create policy "qr_public_insert" on public.quote_requests
  for insert to anon, authenticated
  with check (true);

-- Lecture : équipe DEC uniquement (jamais le public)
create policy "qr_team_select" on public.quote_requests
  for select to authenticated
  using (public.is_team());

-- Modification (statut…) : équipe DEC
create policy "qr_team_update" on public.quote_requests
  for update to authenticated
  using (public.is_team())
  with check (public.is_team());

-- Suppression (nettoyage spam) : équipe DEC
create policy "qr_team_delete" on public.quote_requests
  for delete to authenticated
  using (public.is_team());

-- ===== profiles =====
-- Lecture : son propre profil + toute l'équipe pour les admin/super_admin
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin_plus());

-- Mise à jour de SON profil (nom complet) — le rôle est verrouillé
-- par le déclencheur protect_profiles, pas par la politique.
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Gestion complète des profils : SUPER ADMIN uniquement
create policy "profiles_insert_super" on public.profiles
  for insert to authenticated
  with check (public.is_super_admin());

create policy "profiles_update_super" on public.profiles
  for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "profiles_delete_super" on public.profiles
  for delete to authenticated
  using (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 6. DROITS D'ACCÈS (grants) — la RLS reste le vrai filtre
-- ----------------------------------------------------------------------------

grant select, insert, update, delete on public.quote_requests to anon, authenticated;
grant select, insert, update, delete on public.profiles       to authenticated;

-- ----------------------------------------------------------------------------
-- 7. DÉCLENCHEURS quote_requests — recréés ici pour que la migration soit
--    autosuffisante (au cas où 0001 n'aurait pas été exécutée en entier)
-- ----------------------------------------------------------------------------

-- updated_at automatique
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists qr_set_updated_at on public.quote_requests;
create trigger qr_set_updated_at
  before update on public.quote_requests
  for each row execute function public.set_updated_at();

-- référence DEC-… générée si le site ne l'a pas fournie
create or replace function public.set_qr_reference()
returns trigger language plpgsql as $$
begin
  if new.reference is null or new.reference = '' then
    new.reference := 'DEC-' || to_char(now(), 'YYMMDD') || '-'
                     || upper(substr(encode(gen_random_bytes(3), 'hex'), 1, 4));
  end if;
  return new;
end;
$$;

drop trigger if exists qr_set_reference on public.quote_requests;
create trigger qr_set_reference
  before insert on public.quote_requests
  for each row execute function public.set_qr_reference();

-- garde anti-spam : max 5 demandes / heure / IP (IP capturée côté serveur)
create or replace function public.qr_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  client_ip inet;
  recent    int;
begin
  client_ip := nullif(
    split_part(
      coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''),
      ',', 1
    ),
    ''
  );
  if client_ip is not null then
    new.ip := client_ip;
    select count(*) into recent
    from public.quote_requests
    where ip = client_ip and created_at > now() - interval '1 hour';
    if recent >= 5 then
      raise exception 'Trop de demandes depuis cette connexion. Appelez le +229 01 66 35 55 09.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists qr_guard_trigger on public.quote_requests;
create trigger qr_guard_trigger
  before insert on public.quote_requests
  for each row execute function public.qr_guard();

-- index (sécurise une exécution sur une base où 0001 n'est pas passée)
create index if not exists qr_created_at_desc_idx on public.quote_requests (created_at desc);
create index if not exists qr_status_idx          on public.quote_requests (status);
create index if not exists qr_phone_idx           on public.quote_requests (phone);
create index if not exists qr_reference_idx       on public.quote_requests (reference);

-- ============================================================================
-- 8. SEED DES 2 SUPER ADMINS (comptes fondateurs DEC)
-- ----------------------------------------------------------------------------
-- ⚠️ À REJOUER si vous (re)créez les comptes plus tard dans Authentication :
--    ces commandes n'affectent que les comptes DÉJÀ existants dans
--    Authentication → Users. Elles sont inoffensives à rejouer.
-- ============================================================================

insert into public.profiles (id, full_name, role)
select u.id, split_part(u.email, '@', 1), 'super_admin'
from auth.users u
where lower(u.email) in ('melvicsotch@gmail.com',
                         'demenagementexpresscotonou@gmail.com')
  and not exists (select 1 from public.profiles p where p.id = u.id);

update public.profiles p
set role      = 'super_admin',
    full_name = coalesce(nullif(p.full_name, ''), split_part(u.email, '@', 1))
from auth.users u
where p.id = u.id
  and lower(u.email) in ('melvicsotch@gmail.com',
                         'demenagementexpresscotonou@gmail.com');

-- ============================================================================
-- FIN — vérifications après exécution (SQL Editor) :
--   select role, count(*) from public.profiles group by role;
--     → une ligne « super_admin | n » pour chaque compte fondateur créé.
--   select count(*) from pg_policies
--    where schemaname='public' and tablename in ('profiles','quote_requests');
--     → 9 politiques.
-- ============================================================================
