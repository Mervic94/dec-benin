# DEC — Site v2.6 : Parcours complet Accueil → Devis → Espace client

Dossier complet, prêt à déployer (Netlify, Vercel, ou tout hébergeur statique).
Site actuel : https://decbenin.netlify.app/

---

## 1. Ce qui a été ajouté

### v2.6 — La section (02) « Finalisez votre demande » intègre le parcours

1. **Étape 2 du parcours** : le ticket d'estimation (01) propose désormais
   **« Finaliser ma demande — étape 2 »** qui amène à la section (02) —
   plus de saut direct vers la connexion avant d'avoir complété la demande.
2. **Champs requis** : nom, **téléphone à 10 chiffres minimum**, date
   souhaitée et **case APDP cochée**. **« Précisions » reste facultatif.**
   Le bouton doré **« Suivre ma demande — créer mon espace » reste
   désactivé** tant que tout n'est pas rempli (feedback en direct, messages
   d'erreur sous chaque champ).
3. **Les boutons WhatsApp et Appel de la section (02) sont retirés** —
   l'envoi passe par le parcours : e-mail pré-rempli + espace client.
4. **Quantités** : chaque objet de **B-2/** affiche sa quantité (steppers
   − / +) et le ticket ajoute la ligne **ARTICLES = quantité totale** des
   éléments sélectionnés. Le détail « 1× Lit double, 2× Carton standard… »
   accompagne le récapitulatif partout (e-mail, espace client, support).
5. **À la validation de (02)** : le récapitulatif complet (identité, trajet
   + repères carte, inventaire avec quantités et total, options, délais,
   créneau, étages, ascenseur) est enregistré (localStorage `dec-recap`),
   **l'application e-mail du client s'ouvre automatiquement, pré-remplie
   vers le Gmail de DEC** (`mailto:demenagementexpresscotonou@gmail.com`,
   objet « Demande de devis DEC-… — Nom », corps = récapitulatif entier) —
   il ne reste qu'à appuyer sur **« Envoyer »**. Le navigateur enchaîne
   ensuite vers **`connexion.html#inscription`** (ou l'espace client si déjà
   connecté) ; un lien « Renvoyer l'e-mail » sert de secours.
6. **Espace client pré-rempli** : à l'atterrissage sur « Nouvelle demande »,
   le récapitulatif complet s'affiche (référence, trajet + distance, volume
   + total articles, inventaire détaillé par article, créneau, étages,
   ascenseur, nom, téléphone) et pré-remplit le formulaire. **L'envoi au
   support enregistre la demande** (avec inventaire + quantités dans la
   base) **et ouvre automatiquement le même e-mail pré-rempli vers DEC**.
   Bouton **« Renvoyer par e-mail »** disponible sur chaque demande.
7. **Support (admin)** : le détail d'une demande affiche téléphone,
   distance, volume + total articles, **inventaire par article** avec
   quantités, créneau, étages et ascenseur ; la colonne volume du tableau
   indique aussi le total d'articles.
8. **Correctif au passage** : les listes d'arrondissement/quartier
   n'injectent plus leur texte d'aide (« — choisissez d'abord un
   arrondissement — ») dans le trajet affiché (ticket, récapitulatif,
   e-mail).

Test automatisé : `scripts/verify_devis_flow.py` (Playwright) —
**20 vérifications OK** (verrou du bouton, 9 vs 10 chiffres, quantités,
récap, mailto Gmail DEC, redirection, espace client pré-rempli, création
de la demande, vue support, 0 erreur JS), captures `/tmp/render/`.

Fichiers modifiés en v2.6 : `devis.html`, `espace-client.html`,
`connexion.html` (versions), `assets/js/estimator.js` **v7**,
`assets/js/inventory.js` **v2**, `assets/js/store.js` **v3**,
`assets/js/espace-client.js` **v3**, `assets/js/admin.js` **v3**,
`assets/js/connexion.js` **v2**, `assets/css/style.css` **v6** (bouton
verrouillé + panneau de confirmation).

### v2.5 — Parcours « Accueil → Devis » : trajet repris, carte interactive, inventaire détaillé

Nouveau chemin de conversion, exactement conforme à la logique demandée :

1. **Index (#devis)** : le bouton « Estimer mon prix » fait défiler la page
   en bas vers l'estimateur qui ne demande que **le départ et l'arrivée**.
   Le bouton doré **« Compléter mon estimation — inventaire, options, délais »**
   enregistre le trajet (sessionStorage `dec-route` : valeurs brutes + référence
   DEC-…) et ouvre `devis.html#estimateur`. La sauvegarde est aussi automatique
   à chaque changement du formulaire. (Remplace le CTA « Créer mon compte »
   de la v2.4 : la saisie détaillée se fait désormais sur `devis.html` ;
   le lien « Suivre ma demande — se connecter » reste présent, et le brouillon
   `dec-draft` continue d'alimenter l'espace client.)
2. **Devis.html — reprise automatique** : les sections **B/ Le trajet**
   (pays, commune, arrondissement, quartier, repère — départ ET arrivée)
   sont **préremplies** avec les valeurs choisies à l'accueil, la **référence
   du ticket est conservée à l'identique** et un bandeau doré
   « Votre trajet saisi à l'accueil a été repris » confirme la reprise.
3. **Carte interactive dans B/** (`assets/js/dec-map.js`, Leaflet +
   OpenStreetMap, bibliothèque hébergée localement dans
   `assets/vendor/leaflet/`) : les repères **D (départ, rouge)** et
   **A (arrivée, doré)** sont localisés **automatiquement** (géocodage
   Nominatim avec repli en cascade : adresse complète → sans quartier →
   commune seule) et **réajustables manuellement au besoin** (glisser-déposer,
   géocodage inverse de l'adresse). La **distance routière réelle** est
   mesurée (OSRM public) ; repli automatique : à vol d'oiseau ×1,3.
   La distance la plus fiable s'affiche sous la carte et **remplace la
   distance indicative du ticket** (sinon table `config.js`). Aucune clé
   d'API, aucune inscription à un service.
4. **B-2/ Inventaire détaillé** (`assets/js/inventory.js`) : 5 pièces
   (Salon & séjour · Chambres · Cuisine & électroménager · Salle de bain &
   buanderie · Cartons & divers), 47 objets aux volumes types (m³),
   steppers **− / +** par objet, sous-total par pièce et **volume total en
   direct**. Choisir un logement en **A/** charge automatiquement
   l'inventaire type correspondant (studio, 2-3 pièces, villa, bureau…),
   tant que l'utilisateur n'a pas modifié la saisie à la main — sinon un
   bouton pulsé « Charger l'inventaire type » propose le preset sans
   écraser. L'inventaire est conservé entre les visites (localStorage).
5. **Ticket récapitulatif enrichi** : **TRAJET = distance mesurée/carte**
   et **VOLUME = volume de l'inventaire** (46,5 m³ · 71 objets dans le test
   villa) ; le message WhatsApp « Envoyer cette estimation » et le
   formulaire détaillé incluent désormais les lignes *Inventaire* et
   *Distance (carte, route)*.
6. Test automatisé : `scripts/test_parcours_devis.py` (Playwright) —
   **32 vérifications OK**, captures `/tmp/render/` (index, bandeau,
   inventaire, carte, mobile).

Fichiers ajoutés/modifiés en v2.5 : `assets/js/dec-map.js` (nouveau),
`assets/js/inventory.js` (nouveau), `assets/vendor/leaflet/` (nouveau),
`assets/js/estimator.js` **v6**, `devis.html`, `index.html`,
`assets/css/style.css` (section « Parcours Accueil → Devis »),
`sitemap.xml` inchangé. Cache-busting : `style.css?v=5`,
`estimator.js?v=6`, `dec-map.js?v=1`, `inventory.js?v=1`.

### v2.4 — Estimateur simplifié (index) + suppression de demande confirmée
1. **Estimateur de la page d'accueil réduit au minimum demandé** :
   il ne demande plus que **le départ et l'arrivée** (cascade
   *Pays → Ville/Commune → Arrondissement → Quartier + repère précis*),
   puis invite le visiteur à **créer son compte ou se connecter**
   (« Créer mon compte & finaliser » / « Se connecter »).
   L'estimation avec les **détails précis** (volume, date, étages,
   options) se fait **dans l'espace client** : le trajet choisi est
   repris automatiquement dans le formulaire « Nouvelle demande ».
2. **Données de localisation officielles intégrées** :
   - `assets/js/data/localites-benin.js` — 77 communes, 546 arrondissements
     et 5 303 quartiers du Bénin (fichier fourni par DEC, source
     découpage territorial — recouper avec INStaD/IGN pour usage officiel).
   - `assets/js/data/geo.js` — 14 pays (Togo, Côte d'Ivoire, Nigeria,
     Ghana, Sénégal, Burkina Faso, Mali, Niger…) pour les départs/arrivées
     hors Bénin.
   La page `devis.html` (formulaire complet + WhatsApp) utilise la même
   cascade : les listes « par defaut » en dur ont disparu.
3. **Suppression d'une demande avec confirmation** (espace client) :
   chaque demande affiche un bouton rouge **« Supprimer cette demande »**.
   Un clic ouvre une **modale de confirmation** (plus de `confirm()`
   du navigateur) : « La demande DEC-… et toute sa conversation seront
   définitivement supprimées… ». La suppression n'est effectuée
   **qu'après le bouton OK (« Oui, supprimer »)** ; « Garder la demande »,
   Échap ou le clic hors de la boîte annulent l'action.
   La demande **et** sa messagerie disparaissent réellement du stockage.
   Le support/admin utilise la même modale pour « Annuler cette demande »
   et « Réinitialiser les données ».

### v2.3 — Espace client & Administration
| Fichier | Rôle |
|---|---|
| `connexion.html` | Inscription + connexion (onglets), comptes de démo affichables |
| `espace-client.html` | Backoffice CLIENT : demande d'estimation, suivi, devis, messagerie, profil |
| `admin.html` | Backoffice SUPPORT/ADMIN : demandes, visites, devis, clients, réglages |
| `assets/js/store.js` | Moteur partagé (chargé par toutes les pages) : comptes, demandes, visites, devis, messagerie |
| `assets/js/connexion.js` | Logique de la page connexion |
| `assets/js/espace-client.js` | Logique de l'espace client |
| `assets/js/admin.js` | Logique du backoffice support |

Le **parcours implémenté** (exactement la logique demandée) :
1. Le client **s'inscrit** puis transmet sa **demande d'estimation**
   depuis son backoffice (ou depuis l'estimateur de l'accueil : le brouillon
   `dec-draft` reprend automatiquement le départ et l'arrivée choisis dans
   « Nouvelle demande »).
2. Le support (admin) **reçoit la requête** et **programme une visite**
   du lieu à déménager → le client est notifié dans sa messagerie
   (+ e-mail de convocation pré-rempli).
3. Après la visite (statut « visite effectuée »), le support **envoie le
   devis** : il arrive **simultanément dans la messagerie du client ET
   par e-mail** (bouton qui ouvre l'e-mail pré-rempli, client en destinataire,
   copie support — voir §7 pour le vrai envoi automatique).
4. Le client **accepte le devis** en un clic ; le support voit le statut
   passer à « Devis accepté » et appelle le client pour le créneau.

Statuts : `Reçue → Visite programmée → Visite effectuée → Devis envoyé → Devis accepté` (+ `Annulée`).

**Comptes de démonstration créés au premier chargement** (mots de passe
hachés SHA-256, stockage 100 % local au navigateur — aucune donnée envoyée
sur Internet) :
| Rôle | E-mail | Mot de passe |
|---|---|---|
| Support / admin | `support@dec-benin.com` | `DEC-admin2026` |
| Client démo | `client@demo.bj` | `demo1234` (avec une demande d'exemple) |

⚠️ **Changez le mot de passe admin** (admin.html → Réglages) avant toute
présentation. Réinitialisez les données de démo (Réglages) pour repartir
de zéro, ou exportez la sauvegarde JSON.

Autres ajouts v2.3 :
- **Témoignages (index)** : le texte du profil est désormais **blanc**,
  posé sur une pastille sombre (lisibilité garantie).
- **Estimateur (accueil + devis)** : il n'affiche **plus aucun montant** —
  uniquement le **VOLUME TOTAL ESTIMÉ**. Le devis ferme est annoncé après
  la visite technique (cohérent avec le nouveau parcours). FAQ et
  données structurées harmonisées.
- **Bouton « Connexion / Mon espace »** dans l'entête et le menu mobile de
  toutes les pages (s'adapte à la session).
- **Logos de paiement** : remplacés par les vraies images fournies par DEC
  (Celtiis Cash ← image 12 · Moov Money ← image 9 · MTN MoMo ← image 6),
  fonds rendus transparents dans `assets/images/pay/`.

### v2.2 — Page Réalisations
| Fichier | Rôle |
|---|---|
| `realisations.html` | Page « Nos Réalisations & Avis clients » |
| `assets/js/realisations-data.js` | **TOUT le contenu de la page** (photos, vidéos, avis, chiffres) |
| `assets/js/realisations.js` | Moteur de la page (filtres, visionneuse plein écran, bulles WhatsApp) |
| `assets/images/realisations/*.svg` | 12 emplacements photo + 4 affiches vidéo à remplacer |

Modifications sur les pages existantes :
- Lien **Réalisations** ajouté dans le menu de toutes les pages (+ menu mobile).
- `sitemap.xml` : pages nouvelles référencées.
- Correction du compteur « 2500+ / 98% / 15+ / 24h » affiché en tout petit
  (`.stat span` → `.stat > span` dans `style.css`).
- Suppression des caractères parasites `ml>` restés après `</html>` sur
  3 pages (a-propos, checklist, services).

## 2. ⚠️ AVANT DE PUBLIER LA PAGE RÉALISATIONS

**Le bandeau « page en préparation » est actuellement MASQUÉ**
(`DRAFT_MODE: false` dans `assets/js/realisations-data.js`).
Attention : la page affiche donc encore des **exemples de présentation**
comme s'ils étaient réels. Pour remettre le bandeau, il suffit de
remettre `DRAFT_MODE: true` dans ce même fichier.

À faire dans `assets/js/realisations-data.js` avant toute communication
officielle ou présentation à un acheteur :

1. **Photos** : déposez vos vraies photos dans
   `assets/images/realisations/` (12 photos, format 4:3 de préférence),
   puis remplacez les chemins `real-01.svg` … par vos fichiers
   (`real-01.jpg` …) dans la liste `gallery`.
2. **Vidéos** : déposez vos `.mp4` dans le même dossier, renseignez `src`
   (et `poster` = image de couverture) dans la liste `videos`.
3. **Avis** : remplacez les 6 exemples par de **vrais retours clients**
   (avec leur accord — prénom + initiale uniquement, jamais de numéro).
4. **Chiffres** : la page reprend les chiffres de l'accueil
   (2500+ déménagements · 98% · 15+ ans · 24h).
   ⚠️ Si le vrai chiffre est « 150+ », corrigez-le ICI **et** sur
   `index.html` en même temps : un écart entre les pages détruit la
   confiance d'un acheteur.
5. **Chiffres d'avis** : le badge « 4,9/5 · 47 avis clients
   WhatsApp » est un EXEMPLE. Mettez votre vraie moyenne et votre
   vrai nombre d'avis dans `avisBadge`, ou supprimez le bloc
   `avisBadge: { ... },` pour masquer complètement le badge.
6. **Dates des avis** : remplacez « Exemple — mois 1 » etc. par de
   vraies dates (ex. « 12/10/2026 »).

Quand tout est remplacé par de vraies données, gardez
`DRAFT_MODE: false` — c'est son état final.

### Rappel important (vente du business à 1,5 M FCFA)
Un faux avis client ou un chiffre gonflé présenté comme réel constitue une
pratique commerciale trompeuse et peut faire échouer une vérification
(due diligence) de l'acheteur. Ne publiez que ce que DEC peut confirmer.

## 3. Déployer

### Option A — Netlify (recommandé, site actuel)
1. Netlify → votre site → **Deploys**.
2. Glissez-déposez le **dossier entier** `dec-site-v2/`.
   Les URLs propres (`/services`, `/realisations`) continuent de fonctionner.

### Option B — Vercel (decbenin.vercel.app)
1. vercel.com → **Add New Project** → deployer le dossier (aucune
   configuration nécessaire : site 100% statique).
2. Sur Vercel, activez « Clean URLs » ou gardez les liens `.html`
   (ils fonctionnent tels quels).

> Après déploiement : ouvrez `/realisations` et vérifiez le menu, les
> filtres, la visionneuse et le bandeau jaune.

## 4. Contenu à fournir plus tard (déjà prévu dans le site)
- `assurance.html` : page « Assurance déménagement » — **EN PLACE** depuis
  cette version (le lien du pied de page et les liens FAQ fonctionnent).
  Contenu générique honnête : protection incluse, inventaire photo,
  couverture transport, marche à suivre en cas de dommage.
  **TODO avant communication officielle** : compléter la section (02) avec
  les garanties officielles DEC (assureur, plafond de couverture, franchise,
  déclaration de valeur — les commentaires `TODO_OFFICIEL` dans la page
  marquent les 3 endroits exacts) et faire confirmer le délai officiel de
  déclaration de sinistre.
- Photos réelles de l'équipe (`a-propos`, emplacements `[Prénom]`).

## 5. Utiliser l'espace client et l'administration

- **Client** : `connexion.html` → « Créer un compte » → `espace-client.html`.
  Onglets : Tableau de bord · Nouvelle demande · Mes demandes · Messagerie · Mon profil.
- **Support** : `connexion.html` avec le compte admin → `admin.html`.
  Onglets : Tableau de bord · Demandes · Messagerie · Clients · Réglages.
- Sur `admin.html`, une demande se traite en trois clics :
  **Programmer la visite** (date, heure, lieu, note) → **Marquer la visite
  effectuée** → **Envoyer le devis** (montant, validité, détail) : le devis
  part dans la messagerie du client et l'e-mail pré-rempli s'ouvre pour
  l'envoi réel. Le client l'accepte depuis son espace.
- Pour une démonstration à un acheteur : ouvrir l'espace client dans une
  fenêtre et l'admin dans une autre (même navigateur) — tout se synchronise
  en direct.

## 6. Où sont les données ?

Tout est stocké **dans le navigateur** (localStorage, clés `dec-db-v1` /
`dec-session-v1`) : comptes, demandes, visites, devis, messages. C'est le
comportement attendu d'une démonstration sans serveur. Conséquences :
- Les données ne sont pas partagées entre appareils ni entre navigateurs.
- Vider le cache du navigateur efface les données de démo.
- Aucune donnée personnelle n'est transmise sur Internet dans cette version.

Sauvegarde : `admin.html` → Réglages → **Exporter la sauvegarde JSON**.
Remise à zéro : Réglages → **Réinitialiser les données de démo**.

## 7. Passer en production (comptes réels + e-mails automatiques)

Quand DEC exploitera réellement le site, remplacer la couche locale par un
petit backend. Plan minimal (Netlify, déjà l'hébergeur) :

1. **Base de données** : Supabase (gratuit) ou Netlify DB — tables
   `users`, `requests`, `visits`, `quotes`, `messages` identiques à la
   structure de `store.js`.
2. **Authentification** : Netlify Identity ou Supabase Auth (mots de passe
   hachés côté serveur, e-mail de confirmation).
3. **E-mails automatiques** : Netlify Function + Resend (ou Brevo/SendGrid) :
   - convocation de visite au moment où le support programme la visite ;
   - devis au moment où le support l'envoie — c'est l'étape qui rend
     l'envoi « messagerie + e-mail » réellement simultané et automatique.
4. **Code à modifier** : uniquement `assets/js/store.js` — remplacer
   `load()/save()` par des appels API (`fetch('/api/...')`). Les 3 pages
   (`connexion`, `espace-client`, `admin`) et leurs scripts restent
   identiques.
5. **Sécurité** : ne jamais stocker de mots de passe en clair ; vérifier
   le rôle admin côté serveur avant chaque action d'administration.

> Temps estimé du branchement : 2-3 jours de développement avec un
> développeur. Pour la vente du site, la version de démonstration
> suffit à faire valider le parcours.
