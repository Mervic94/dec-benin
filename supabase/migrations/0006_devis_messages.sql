-- ============================================================================
-- DEC — Migration 0006 : MESSAGERIE SERVEUR (devis_messages)
-- ----------------------------------------------------------------------------
-- Projet Supabase : meuqxorqaolhxaxzbxbt
-- Suite de 0002 (quote_requests + rôles). Table DÉDIÉE aux messages
-- client ↔ équipe, rattachés à une demande par sa référence unique.
--
-- PRINCIPE (« serveur maître, local miroir ») :
--   · la base Supabase est la seule source de vérité des conversations ;
--   · le navigateur du client n'en garde qu'un MIROIR (lecture hors ligne) ;
--   · un client hors ligne écrit dans une file d'attente locale, vidée
--     automatiquement au retour du réseau via l'Edge Function « suivi-api » ;
--   · l'équipe répond depuis le CRM (crm.html), en direct sur la table.
--
-- SÉCURITÉ :
--   · le grand public (anon) n'a AUCUN accès direct à la table :
--     le client passe obligatoirement par « suivi-api », qui vérifie
--     la paire référence + téléphone, limite le débit (anti-énumération,
--     anti-spam) et ne peut donc pas usurper un fil de discussion ;
--   · l'équipe (comptes Supabase Auth, rôle staff/admin/super_admin)
--     lit, répond et marque « lu » directement (RLS is_team()).
--
-- IDEMPOTENTE : peut être exécutée plusieurs fois sans erreur ni doublon.
-- À exécuter : Supabase → SQL Editor → New query → coller TOUT → Run.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABLE devis_messages
--    devis_ref → quote_requests.reference (UNIQUE) : suppression d'une
--    demande ⇒ suppression de sa conversation (cascade).
-- ----------------------------------------------------------------------------
create table if not exists public.devis_messages (
  id          uuid primary key default gen_random_uuid(),
  devis_ref   text not null
              references public.quote_requests (reference) on delete cascade,
  sender      text not null check (sender in ('client', 'equipe')),
  body        text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at  timestamptz not null default now(),
  read_equipe boolean not null default false,   -- vu par l'équipe (badge CRM)
  read_client boolean not null default false    -- vu par le client (badge espace)
);

create index if not exists dm_ref_created_idx
  on public.devis_messages (devis_ref, created_at);

-- Badge « messages non lus » du CRM : scan rapide des fils non traités
create index if not exists dm_unread_equipe_idx
  on public.devis_messages (devis_ref)
  where sender = 'client' and read_equipe = false;

-- ----------------------------------------------------------------------------
-- 2. RLS — on repart d'une page blanche puis recréation
-- ----------------------------------------------------------------------------
alter table public.devis_messages enable row level security;

do $$
declare r record;
begin
  for r in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'devis_messages'
  loop
    execute format('drop policy if exists %I on public.devis_messages', r.policyname);
  end loop;
end $$;

-- Équipe DEC (CRM connecté) : lecture de toutes les conversations
create policy "dm_team_select" on public.devis_messages
  for select to authenticated
  using (public.is_team());

-- Équipe DEC : répondre (uniquement en tant qu'équipe)
create policy "dm_team_insert" on public.devis_messages
  for insert to authenticated
  with check (public.is_team() and sender = 'equipe');

-- Équipe DEC : marquer les messages du client comme lus
create policy "dm_team_update" on public.devis_messages
  for update to authenticated
  using (public.is_team())
  with check (public.is_team());

-- Client anonyme : AUCUNE politique → aucun INSERT/SELECT direct.
-- Tout le trafic client passe par l'Edge Function « suivi-api »
-- (référence + téléphone vérifiés côté serveur, débit limité),
-- qui écrit et lit avec la clé service_role (contourne la RLS).

-- ----------------------------------------------------------------------------
-- 3. GRANTS — l'équipe via PostgREST ; le public : rien.
-- ----------------------------------------------------------------------------
grant select, insert, update on public.devis_messages to authenticated;

-- ============================================================================
-- FIN — vérifications après exécution (SQL Editor) :
--   select count(*) from pg_policies
--    where schemaname='public' and tablename='devis_messages';  -- → 3
--   select * from public.devis_messages limit 1;  -- doit répondre « 0 lignes »
-- ============================================================================
