-- ============================================================================
-- DEC — Migration 0001 : CRM devis (quote_requests) + rôles admin/staff
-- ----------------------------------------------------------------------------
-- Projet Supabase : meuqxorqaolhxaxzbxbt
-- IDEMPOTENTE : peut être exécutée plusieurs fois sans erreur ni doublon.
-- À exécuter : Supabase → SQL Editor → New query → coller → Run.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. PROFILS & RÔLES  (client / staff / admin)
--    Chaque compte créé dans Authentication reçoit automatiquement une ligne
--    ici avec role = 'client'. DEC passera son compte à 'admin' (voir README).
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  role       text not null default 'client'
             check (role in ('client', 'staff', 'admin')),
  full_name  text,
  created_at timestamptz not null default now()
);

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

-- Helper : true si l'utilisateur courant est staff ou admin.
-- security definer = évite la récursion RLS sur la table profiles.
create or replace function public.is_staff_or_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('staff', 'admin')
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. TABLE quote_requests
-- ----------------------------------------------------------------------------
create table if not exists public.quote_requests (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  reference        text unique,               -- ex. DEC-261214-A3F8 (site ou auto)
  client_name      text not null,
  phone            text not null,
  email            text,
  departure_city   text not null,
  arrival_city     text not null,
  service_type     text not null,             -- 'express' | 'flex' | autre libellé site
  estimated_price  numeric not null check (estimated_price >= 0),
  estimated_volume numeric,                   -- m³ (optionnel)
  details          jsonb not null default '{}'::jsonb,  -- inventaire complet + options
  status           text not null default 'pending'
                   check (status in ('pending','contacted','confirmed','completed','cancelled')),
  ip               inet                       -- capturé côté serveur (anti-spam)
);

create index if not exists qr_created_at_desc_idx on public.quote_requests (created_at desc);
create index if not exists qr_status_idx          on public.quote_requests (status);
create index if not exists qr_phone_idx           on public.quote_requests (phone);
create index if not exists qr_reference_idx       on public.quote_requests (reference);

-- updated_at automatique à chaque UPDATE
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

-- Référence DEC-… générée si le site ne l'a pas fournie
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

-- ----------------------------------------------------------------------------
-- 3. GARDE ANTI-SPAM  (max 5 demandes / heure / IP — IP prise côté serveur,
--    jamais confiée au navigateur). Visée d'exception → PostgREST renvoie
--    une erreur que le site transforme en repli WhatsApp, rien n'est bloqué.
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 4. RLS (Row Level Security)
--    INSERT  : ouvert aux visiteurs anonymes (role anon) → le formulaire en ligne.
--    SELECT/UPDATE/DELETE : réservés aux comptes authentifiés staff/admin.
-- ----------------------------------------------------------------------------
alter table public.profiles       enable row level security;
alter table public.quote_requests enable row level security;

-- profiles : chacun voit le sien ; staff/admin voient tous les profils
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_staff_or_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- quote_requests
drop policy if exists "qr_public_insert" on public.quote_requests;
create policy "qr_public_insert" on public.quote_requests
  for insert to anon, authenticated
  with check (true);

drop policy if exists "qr_staff_select" on public.quote_requests;
create policy "qr_staff_select" on public.quote_requests
  for select to authenticated
  using (public.is_staff_or_admin());

drop policy if exists "qr_staff_update" on public.quote_requests;
create policy "qr_staff_update" on public.quote_requests
  for update to authenticated
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

drop policy if exists "qr_staff_delete" on public.quote_requests;
create policy "qr_staff_delete" on public.quote_requests
  for delete to authenticated
  using (public.is_staff_or_admin());

-- ============================================================================
-- Fin — vérification rapide après exécution :
--   select * from public.quote_requests limit 1;   -- doit répondre « 0 lignes »
-- ============================================================================
