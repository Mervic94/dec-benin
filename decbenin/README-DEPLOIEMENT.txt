PAQUET COMPLET DU SITE DEC — PRÊT À UPLOADER
=============================================

CE PAQUET CONTIENT
------------------
Toutes les pages actuelles de decbenin.netlify.app, conservées à
l'identique, PLUS le nouvel estimateur :

  index.html      — page d'accueil (inchangée, sauf : l'ancien formulaire
                    de devis intégré est remplacé par un panneau qui ouvre
                    le nouvel estimateur, et le bouton « Estimer mon prix »
                    du héro pointe vers devis.html)
  services.html, faq.html, contact.html, a-propos.html,
  organiser.html, checklist.html, 404.html          — inchangées
  devis.html      — REMPLACÉE par le nouvel estimateur (design DEC,
                    parcours A→E, 15 pays CEDEAO, Bénin par défaut,
                    WhatsApp +229 01 66 35 55 09)
  style.css, app.js, geo.json — fichiers du nouvel estimateur (racine)
  assets/         — css, js et images d'origine du site (inchangés)
  favicon.svg     — inchangé

La navigation de toutes les pages (construite par assets/js/main.js)
pointe déjà vers devis.html : le nouvel estimateur est donc ouvert
depuis tous les menus et boutons du site, automatiquement.

UPLOAD (Netlify)
----------------
app.netlify.com → votre site → onglet Deploys → glissez-déposez CE
DOSSIER COMPLET. Toutes les pages existantes sont conservées, l'accueil
reste l'accueil, et la page Devis devient le nouvel estimateur.
Testez ensuite avec Ctrl+F5 (cache navigateur).

LIENS DÉJÀ MORTS SUR VOTRE SERVEUR ACTUEL (non causés par ce paquet)
--------------------------------------------------------------------
Ces fichiers n'existent pas sur le serveur et y retournent déjà 404 :
  - assurance.html            (lien présent dans la FAQ de l'accueil)
  - assets/images/equipe-1/2/3.webp      (page À propos)
  - assets/images/residentiel.webp, professionnel.webp, emballage.webp,
    manutention.webp, interurbain.webp, international.webp  (page Services)
Ce paquet reproduit fidèlement le comportement actuel du site.
Dites-le si vous voulez que ces liens/images soient réparés ou retirés.

PERSONNALISATION
----------------
Tarifs, numéro WhatsApp, coordonnées : tout en haut de app.js (bloc CONFIG).
Localités des 15 pays : geo.json (Bénin = 12 départements, 77 communes).
