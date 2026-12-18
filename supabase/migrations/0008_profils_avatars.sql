-- ============================================================================
-- DEC — Migration 0008 : PROFILS (téléphone) + AVATARS (photo de profil)
-- ----------------------------------------------------------------------------
-- Projet Supabase : meuqxorqaolhxaxzbxbt — décembre 2026
--
-- ⚠️ À EXÉCUTER APRÈS le paquet DEC_SQL_COMPLET_A_COLLER.sql (migrations
--    0001 → 0006), et AVANT de tester le CRM : l'écran « Mon profil » du
--    CRM lit désormais les colonnes phone / avatar_url. Tant que 0008
--    n'est pas passée, la connexion CRM peut afficher
--    « Ce compte n'a pas accès au CRM » à cause de la colonne manquante.
--
-- CE QUE FAIT CETTE MIGRATION :
--   1. Ajoute aux profils DEC les colonnes « phone » et « avatar_url »
--      (utilisées par « Mon profil » du CRM : nom complet, téléphone, photo).
--   2. Crée le bucket de stockage PUBLIC « avatars » (photos de profil).
--   3. Pose les politiques RLS du bucket :
--        · lecture publique (affichage dans le CRM) ;
--        · écriture/suppression limitée à SON dossier avatars/<son-id>/.
--
-- IDEMPOTENTE : peut être exécutée plusieurs fois sans erreur ni doublon.
-- À exécuter : Supabase → SQL Editor → New query → coller TOUT → Run.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Colonnes du profil : téléphone + photo
-- ----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists phone      text,
  add column if not exists avatar_url text;

-- ----------------------------------------------------------------------------
-- 2) Bucket public « avatars » (photos de profil de l'équipe DEC)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 3) Politiques RLS du bucket
--    · av_public_read : tout le monde peut AFFICHER une photo (URL publique) ;
--    · av_*_own       : un compte connecté ne peut écrire/supprimer QUE dans
--                       son propre dossier  avatars/<son-uuid>/…
--                       (c'est ainsi que le CRM nomme les fichiers).
-- ----------------------------------------------------------------------------
drop policy if exists "av_public_read" on storage.objects;
create policy "av_public_read" on storage.objects
  for select
  using (bucket_id = 'avatars');

drop policy if exists "av_insert_own" on storage.objects;
create policy "av_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "av_update_own" on storage.objects;
create policy "av_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "av_delete_own" on storage.objects;
create policy "av_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- VÉRIFICATIONS après exécution (onglets de résultats du SQL Editor) :
--   select column_name from information_schema.columns
--    where table_schema='public' and table_name='profiles'
--      and column_name in ('phone','avatar_url');        → 2 lignes.
--   select id, public from storage.buckets where id='avatars';
--                                                         → 1 ligne, true.
--   select policyname from pg_policies
--    where schemaname='storage' and tablename='objects'
--      and policyname like 'av_%';                       → 4 politiques.
-- ============================================================================
