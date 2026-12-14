-- ============================================================================
-- DEC — Migration 0003 : FINALISATION DU BACKEND (à exécuter le 14/12/2026)
-- ----------------------------------------------------------------------------
-- ÉTAT VÉRIFIÉ EN LIGNE le 14/12/2026 (sondes PostgREST, projet meuqxorqaolhxaxzbxbt) :
--   · Migrations 0001 + 0002 DÉJÀ EXÉCUTÉES : table quote_requests complète,
--     politiques RLS posées (qr_public_insert / qr_team_*), déclencheurs en
--     place, fonctions is_team / is_admin_plus / role_of / is_staff_or_admin
--     présentes ;
--   · INSERTION PUBLIQUE FONCTIONNELLE (test réel : HTTP 201) ;
--   · CHECK estimated_price >= 0 et CHECK status (pending / contacted /
--     confirmed / completed / cancelled) actifs — cohérents avec le CRM ;
--   · DÉFAUT DÉTECTÉ : la colonne « details » est de type TEXT alors que le
--     site (estimator.js) envoie un OBJET JSON → chaque envoi échouerait
--     (erreur 42804). Cette migration convertit details en JSONB ;
--   · 4 lignes de test « SONDE… » ont été créées par les vérifications :
--     conservez-les pour le premier test CRM (changement de statut puis
--     suppression par un super admin), elles sont identifiables par le
--     téléphone 0100000000 / client « SONDE ».
--
-- IDEMPOTENTE : peut être relancée sans risque. Relancez-la après la création
-- des 2 comptes fondateurs dans Authentication → Users (le seed final prendra
-- alors effet).
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1) details : TEXT → JSONB
--    Le site, le CRM et l'e-mail automatique attendent un objet JSON.
--    USING tolérant : une éventuelle note texte libre devient {"libre": "..."}
--    au lieu de faire échouer la conversion.
-- ---------------------------------------------------------------------------
alter table public.quote_requests
  alter column details type jsonb
  using case
    when details is null or btrim(details) = '' then '{}'::jsonb
    when details ~ '^\s*(\{|\[)' then details::jsonb
    else jsonb_build_object('libre', details)
  end;

alter table public.quote_requests
  alter column details set default '{}'::jsonb;


-- ---------------------------------------------------------------------------
-- 2) Garde anti-spam : robuste au type de la colonne ip (inet ou text)
--    Maximum 5 demandes / heure / IP, IP capturée côté serveur.
-- ---------------------------------------------------------------------------
create or replace function public.qr_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  client_ip inet;
  recent    int;
  ip_col    text;
begin
  select udt_name into ip_col
  from information_schema.columns
  where table_schema = 'public' and table_name = 'quote_requests'
    and column_name = 'ip';

  client_ip := nullif(
    split_part(
      coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''),
      ',', 1
    ),
    ''
  );
  if client_ip is not null then
    if ip_col = 'inet' then
      new.ip := client_ip;
    else
      new.ip := host(client_ip);
    end if;
    select count(*) into recent
    from public.quote_requests
    where ip::text = host(client_ip)
      and created_at > now() - interval '1 hour';
    if recent >= 5 then
      raise exception 'Trop de demandes depuis cette connexion. Appelez le +229 01 66 35 55 09.';
    end if;
  end if;
  return new;
end;
$$;


-- ---------------------------------------------------------------------------
-- 3) Nouveau compte Auth → profil automatique
--    Rôle « client » posé EXPLICITEMENT (indépendant du défaut de la colonne).
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    'client'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;


-- ---------------------------------------------------------------------------
-- 4) Contrainte de rôles garantie : client / staff / admin / super_admin
--    Retire toute contrainte « role » plus ancienne et plus restrictive
--    (par exemple sans super_admin), puis pose la bonne si absente.
-- ---------------------------------------------------------------------------
do $$
declare
  c_name text;
  c_def  text;
begin
  select conname, pg_get_constraintdef(oid) into c_name, c_def
  from pg_constraint
  where conrelid = 'public.profiles'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%role%';
  if c_name is not null and c_def not ilike '%super_admin%' then
    execute format('alter table public.profiles drop constraint %I', c_name);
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


-- ---------------------------------------------------------------------------
-- 5) SEED des 2 super admins (fondateurs DEC)
--    Melvicsotch@gmail.com et demenagementexpresscotonou@gmail.com
--    Les comptes doivent exister dans Authentication → Users ; sinon,
--    créez-les puis relancez CE SCRIPT (idempotent).
-- ---------------------------------------------------------------------------
insert into public.profiles (id, role, full_name)
select u.id,
       'super_admin',
       coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
                split_part(u.email, '@', 1))
from auth.users u
where lower(u.email) in ('melvicsotch@gmail.com',
                         'demenagementexpresscotonou@gmail.com')
on conflict (id) do update set role = 'super_admin';


-- ============================================================================
-- 6) VÉRIFICATIONS — lisez l'onglet Results après l'exécution
-- ============================================================================
-- a) Les 2 fondateurs doivent apparaître avec le rôle super_admin :
select u.email, p.role
from public.profiles p join auth.users u on u.id = p.id
where p.role = 'super_admin' order by u.email;

-- b) details doit afficher « jsonb » (+ présence des colonnes trajet/volume) :
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'quote_requests'
  and column_name in ('details', 'departure_city', 'arrival_city', 'estimated_volume');

-- ============================================================================
-- Si (a) affiche moins de 2 lignes : créez le ou les comptes manquants dans
-- Authentication → Users, puis relancez ce fichier entier (idempotent).
-- ============================================================================
