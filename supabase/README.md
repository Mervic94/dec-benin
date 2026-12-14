# DEC — Backend Supabase (projet `meuqxorqaolhxaxzbxbt`)

Backend CRM du site https://decbenin.vercel.app : chaque estimation de devis
est **enregistrée en base AVANT la redirection WhatsApp** (jamais bloquante),
visible dans le CRM en ligne `crm.html`, avec e-mail de notification
automatique et gestion de l'équipe par les super admins.

## Contenu

| Fichier | Rôle |
|---|---|
| `migrations/0001_quote_requests.sql` | Migration initiale (table + déclencheurs + RLS). **DÉJÀ EXÉCUTÉE en ligne** (vérifié 14/12/2026) |
| `migrations/0002_crm_equipe_super_admin.sql` | Rôles + politiques RLS + protection `profiles`. **DÉJÀ EXÉCUTÉE en ligne** (vérifié 14/12/2026 : fonctions `is_team`/`is_admin_plus` actives, insertion publique testée HTTP 201) |
| `migrations/0003_finalisation_details_jsonb.sql` | **À EXÉCUTER** : corrige `details` (TEXT → JSONB — sinon les envois du site échouent), robustesse anti-spam, contrainte de rôles, seed des 2 super admins |
| `functions/devis-notify/index.ts` | Edge Function : e-mail Resend à chaque nouveau devis |
| `functions/manage-users/index.ts` | Edge Function : gestion de l'équipe (réservée aux super admins) |
| `../crm.html` | CRM en ligne : devis + panneau « Équipe » |
| `../assets/js/supabase-config.js` | URL + clé anon (publiques par conception) |

## Hiérarchie des rôles

| Rôle | Qui | Droits |
|---|---|---|
| `super_admin` | **Uniquement** `melvicsotch@gmail.com` et `demenagementexpresscotonou@gmail.com` (fondateurs) | Tout + panneau « Équipe » : créer des comptes, attribuer admin/staff, réinitialiser les mots de passe, supprimer un accès |
| `admin` | Membres créés par un super admin | Devis : consultation + modification des statuts |
| `staff` | Membres créés par un super admin | Devis : consultation + statuts |
| `client` | Comptes de l'espace client du site | Aucun accès au CRM |

Protections actives (base + Edge Function) :
- impossible de créer ou devenir `super_admin` via le CRM ;
- un compte super admin ne peut être modifié/supprimé/réinitialisé que via le dashboard Supabase ;
- personne ne peut changer un rôle par lui-même (déclencheur SQL `protect_profiles`) ;
- les comptes clients (`client`) ne voient ni les devis ni l'équipe.

## État de la base au 14/12/2026 (sondes PostgREST)
- Migrations 0001 + 0002 **déjà exécutées** : politiques RLS en place,
  insertion publique **fonctionnelle** (test réel HTTP 201), CHECK
  `estimated_price >= 0` et CHECK `status` (pending/contacted/confirmed/
  completed/cancelled) actifs, defaults `status='pending'` et `details='{}'`.
- Défaut restant : colonne `details` en TEXT → corrigé par **0003** (JSONB).
- 4 lignes de test « SONDE » (client `SONDE`, téléphone `0100000000`) ont
  été créées par les vérifications : utilisez-les pour le premier test CRM
  (changement de statut, puis suppression par un super admin).

## Mise en route — dans cet ordre

### Étape 1 — Exécuter la migration 0003 (2 min)
Supabase → **SQL Editor** → New query → coller TOUT
`migrations/0003_finalisation_details_jsonb.sql` → **Run**.
(Idempotente : relançable sans risque. Corrige `details` en JSONB — sans
elle, chaque envoi du site échouerait silencieusement — et pose le seed
super admin.)

Vérification à l'écran : (a) 2 fondateurs `super_admin`, (b) `details` = `jsonb`.

### Étape 2 — Créer les 2 comptes fondateurs (2 min)
1. Supabase → **Authentication** → Add user → `melvicsotch@gmail.com` +
   mot de passe fort (12 car. min) → **Create user** (auto-confirm).
2. Idem pour `demenagementexpresscotonou@gmail.com`.
3. **Relancer 0003 en entier** (section 5 : seed `super_admin` des comptes
   désormais existants).
   Vérification : `select u.email, p.role from public.profiles p
   join auth.users u on u.id = p.id where p.role = 'super_admin';` → 2 lignes.

### Étape 3 — Déployer les 2 Edge Functions (5 min)
Supabase → **Edge Functions** → Create a new function (éditeur web) :
1. nom `devis-notify` → coller `functions/devis-notify/index.ts` → Deploy ;
2. nom `manage-users` → coller `functions/manage-users/index.ts` → Deploy.
Secrets nécessaires (Edge Functions → Secrets) :
- `RESEND_API_KEY` = clé `re_…` de Resend (étape 4) ;
- `WEBHOOK_SECRET` = une phrase aléatoire (ex. `dec-hook-2026-XXXX`).
Aucun secret pour `manage-users` (URL + service role injectés automatiquement).

### Étape 4 — Compte Resend (5 min)
1. Créer le compte sur resend.com **avec le Gmail de DEC**
   (`demenagementexpresscotonou@gmail.com`) — en mode test, l'e-mail
   d'alerte arrive ainsi directement sur ce Gmail.
2. Créer une **clé API** (`re_…`) → la coller dans `RESEND_API_KEY`.
3. Plus tard (optionnel) : vérifier un domaine propre pour envoyer à
   n'importe quelle adresse et personnaliser `RESEND_FROM`.

### Étape 5 — Webhook « nouveau devis » (3 min)
Supabase → **Database → Webhooks** → New webhook :
- Table : `quote_requests` · Événement : **INSERT** · Méthode : POST
- URL : `https://meuqxorqaolhxaxzbxbt.supabase.co/functions/v1/devis-notify`
- En-tête : `x-webhook-secret` = la même valeur qu'à l'étape 3.

### Étape 6 — Tester en 2 minutes
1. Ouvrir https://decbenin.vercel.app/devis → remplir le formulaire → envoyer.
2. SQL Editor : `select reference, client_name, status from quote_requests;`
   → la ligne est là (statut `pending`).
3. Un e-mail arrive sur le Gmail de DEC (si étapes 3-5 faites).
4. Ouvrir https://decbenin.vercel.app/crm.html → se connecter avec un compte
   fondateur → la demande apparaît, changer son statut, exporter en CSV.
5. Supprimer les 4 lignes « SONDE » (client `SONDE`) : bouton de la ligne
   — réservé au super admin.
6. Onglet **Équipe** → créer un compte `staff` → se connecter avec sur un
   autre navigateur → l'onglet Équipe doit rester invisible.

## Clé publique `anon`
L'URL et la clé anon sont publiques par conception (protégées par RLS) et
vivent dans `assets/js/supabase-config.js`.
⚠️ La clé collée dans la conversation les 13-14/12 était **corrompue en un
caractère** (b/p, position 54 du payload) — la version corrigée est validée
(HTTP 200) et c'est elle qui est en ligne dans `supabase-config.js`.

## Notes de sécurité
- La garde anti-spam limite à **5 demandes / heure / IP** (IP capturée côté
  serveur par le déclencheur `qr_guard` ; l'erreur éventuelle ne bloque
  jamais le parcours client : repli backend Vercel puis mailto).
- Aucun secret Resend n'apparaît dans le site : tout vit côté Supabase.
- `crm.html` est en `noindex` ; l'accès exige une session Supabase Auth de
  l'équipe. Les comptes `client` (espace client du site) sont refusés.
