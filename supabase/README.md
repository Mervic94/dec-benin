# DEC — Backend Supabase (projet `meuqxorqaolhxaxzbxbt`)

Backend CRM du site https://decbenin.vercel.app : chaque estimation de devis
est **enregistrée en base avant la redirection WhatsApp**, visible dans un
tableau de bord admin, avec e-mail de notification automatique.

## Contenu

| Fichier | Rôle |
|---|---|
| `migrations/0001_quote_requests.sql` | Migration SQL **idempotente** : tables, déclencheurs, RLS, anti-spam |
| `functions/devis-notify/index.ts` | Edge Function : e-mail Resend à chaque nouveau devis |

## Mise en route — 5 étapes exactes

### Étape 1 — Exécuter la migration (2 min)
Supabase → **SQL Editor** → New query → coller tout
`migrations/0001_quote_requests.sql` → **Run**.
Vérification : `select * from quote_requests;` → « 0 lignes », aucune erreur.

### Étape 2 — Créer le compte admin DEC (2 min)
1. Supabase → **Authentication** → Add user → `demenagementexpresscotonou@gmail.com`
   + mot de passe fort (12 car. min) → **Create user** (auto-confirm).
2. SQL Editor → donner le rôle admin :
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'demenagementexpresscotonou@gmail.com');
```

### Étape 3 — Clé publique `anon` (déjà faite côté Vercel)
L'URL du projet (`https://meuqxorqaolhxaxzbxbt.supabase.co`) et la clé
`anon` sont **publiques par conception** (protégées par RLS) : elles seront
écrites en clair dans `assets/js/config.supabase.js` au branchement du site.
⚠️ La clé partagée le 13/12 dans la conversation est **invalide** (testée :
HTTP 401) — la re-copier intégralement depuis Supabase → Settings → API.

### Étape 4 — Compte Resend (5 min)
1. Créer le compte sur resend.com **avec le Gmail de DEC**
   (`demenagementexpresscotonou@gmail.com`) — en mode test, l'e-mail
d'alerte arrive ainsi directement sur ce Gmail.
2. Créer une **clé API** (`re_…`).
3. Plus tard (optionnel) : vérifier un domaine propre pour envoyer à n'importe
   quelle adresse et personnaliser `RESEND_FROM`.

### Étape 5 — Déployer la fonction + le webhook (5 min)
1. Supabase → **Edge Functions** → Create a new function → nommer
   `devis-notify` → coller `functions/devis-notify/index.ts` → Deploy.
   (ou CLI : `npx supabase functions deploy devis-notify --project-ref meuqxorqaolhxaxzbxbt`)
2. Secrets (Edge Functions → Secrets) :
   - `RESEND_API_KEY` = clé `re_…` de l'étape 4
   - `WEBHOOK_SECRET` = une phrase aléatoire (ex. `dec-hook-2026-<aléatoire>`)
3. Database → **Webhooks** → New webhook :
   - Table : `quote_requests` · Événement : **INSERT**
   - Méthode : POST · URL :
     `https://meuqxorqaolhxaxzbxbt.supabase.co/functions/v1/devis-notify`
   - En-tête : `x-webhook-secret` = la même valeur qu'au 2)

## Tester en 1 minute
Supabase → SQL Editor :
```sql
insert into quote_requests (client_name, phone, departure_city, arrival_city,
                            service_type, estimated_price, details)
values ('Test DEC', '0166355509', 'Cotonou', 'Calavi', 'express', 45000, '{"test":true}');
```
→ un e-mail doit arriver sur le Gmail de DEC, avec le lien WhatsApp du
faux client et la référence générée. Supprimer ensuite :
`delete from quote_requests where details->>'test' = 'true';`
(doit être fait connecté en admin, ou via SQL Editor).

## Ce que le code du site ajoutera ensuite (branchement — à venir)
1. `assets/js/config.supabase.js` — URL + clé anon (publiques).
2. `assets/js/estimator.js` — insert dans `quote_requests` avant l'ouverture
   WhatsApp (timeout 4 s, WhatsApp **jamais** bloqué, repli e-mail conservé).
3. `crm.html` (nouveau, autonome, Tailwind CDN) — connexion admin, tableau
   trié par date, filtres par statut, recherche nom/téléphone, changement de
   statut en direct, export CSV. L'admin.html existant reste intact.
4. Vérification de bout en bout puis mise en ligne.
