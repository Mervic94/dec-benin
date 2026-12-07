/* ============================================================
   DEC — DONNÉES « NOS RÉALISATIONS & AVIS CLIENTS »
   realisations-data.js v1.0

   ⚠️⚠️⚠️  À LIRE AVANT PUBLICATION  ⚠️⚠️⚠️
   TOUT le contenu de cette page se règle ICI, dans ce fichier.
   DRAFT_MODE contrôle l'affichage du bandeau « page en
   préparation » : true = bandeau visible, false = bandeau masqué.
   ⚠️ État actuel : false (bandeau masqué). Les photos SVG, les
   dates « Exemple — mois X » et les avis ci-dessous restent des
   EXEMPLES tant qu'ils n'ont pas été remplacés : remettez
   DRAFT_MODE à true tant que ce n'est pas fait, surtout avant
   toute communication officielle ou présentation à un acheteur.

   ── COMMENT REMPLIR ─────────────────────────────────────────
   1. PHOTOS  : déposez vos vraies photos dans
        assets/images/realisations/
      puis remplacez le chemin "…/real-01.svg" par votre fichier
      (ex. "…/real-01.jpg") dans la liste `gallery` ci-dessous.
   2. VIDÉOS  : déposez vos fichiers .mp4 dans le même dossier,
      mettez le chemin dans `src`, et un poster (image de
      couverture) dans `poster`.
   3. Avis    : remplacez les 6 exemples par de VRAIS retours
      clients (avec leur accord). Prénom + initiale uniquement
      (ex. « Aïcha K. ») — jamais de numéro de téléphone.
   4. Chiffres : ajustez `stats` ci-dessous.

   ── COHÉRENCE DES CHIFFRES (IMPORTANT) ──────────────────────
   La page d'accueil affiche déjà : 2500+ déménagements · 98 %
   de clients satisfaits · 15+ ans d'expérience · réponse 24 h.
   Gardez LES MÊMES chiffres ici, ou corrigez les deux pages
   en même temps. Un acheteur vérifiera : un écart entre les
   pages détruit la confiance (et fait chuter la valeur perçue
   du business lors de la vente).

   ── RAPPEL CONFORMITÉ (APDP — Bénin) ───────────────────────
   Un faux avis client présenté comme réel = pratique
   commerciale trompeuse, surtout dans une perspective de
   vente du business. Ne publiez QUE des avis authentiques.
   ============================================================ */

window.DEC_REALISATIONS = {

  /* true  = bandeau « page en préparation » affiché + badges
            « Exemple » sur les avis (mode brouillon).
     false = bandeau masqué : à réserver aux vraies données.
     Remettez true si des exemples sont encore en place. */
  DRAFT_MODE: false,

  /* ---- Chiffres affichés (alignés sur la page d'accueil) ---- */
  stats: [
    { n: 2500, suffix: "+",  fr: "déménagements réalisés",      en: "moves completed" },
    { n: 98,   suffix: "%",  fr: "de clients satisfaits",       en: "satisfied clients" },
    { n: 15,   suffix: "+",  fr: "années d'expérience",         en: "years of experience" },
    { n: 24,   suffix: "h",  fr: "de réponse garantie",         en: "guaranteed reply" }
  ],

  /* Badge affiché au-dessus de la section avis.
     ⚠️ EXEMPLE : remplacez par votre vraie moyenne et votre
     vrai nombre d'avis (ou supprimez la ligne pour masquer). */
  avisBadge: { note: "4,9/5", count: 47 },

  /* ---- Galerie : 12 photos ----
     cat : "res" | "bur" | "emb" | "inter"                          */
  gallery: [
    { src: "assets/images/realisations/real-01.svg", cat: "res",   fr: "Villa 4 pièces — Fidjrossè",                en: "4-bedroom villa — Fidjrossè" },
    { src: "assets/images/realisations/real-02.svg", cat: "res",   fr: "Appartement 2–3 pièces — Calavi",           en: "2–3 room apartment — Calavi" },
    { src: "assets/images/realisations/real-03.svg", cat: "res",   fr: "Chargement camion dédié",                   en: "Loading the dedicated truck" },
    { src: "assets/images/realisations/real-04.svg", cat: "bur",   fr: "Transfert de bureau — Cotonou centre",      en: "Office relocation — downtown Cotonou" },
    { src: "assets/images/realisations/real-05.svg", cat: "bur",   fr: "Commerce & stock — déménagement pro",       en: "Shop & stock — business move" },
    { src: "assets/images/realisations/real-06.svg", cat: "emb",   fr: "Emballage complet — vaisselle & fragiles",  en: "Full packing — dishes & fragile items" },
    { src: "assets/images/realisations/real-07.svg", cat: "emb",   fr: "Calage & protection des meubles",           en: "Padding & furniture protection" },
    { src: "assets/images/realisations/real-08.svg", cat: "emb",   fr: "Manutention spécialisée",                   en: "Specialized handling" },
    { src: "assets/images/realisations/real-09.svg", cat: "inter", fr: "Cotonou → Parakou",                         en: "Cotonou → Parakou" },
    { src: "assets/images/realisations/real-10.svg", cat: "inter", fr: "Cotonou → Porto-Novo",                      en: "Cotonou → Porto-Novo" },
    { src: "assets/images/realisations/real-11.svg", cat: "res",   fr: "Livraison & installation",                  en: "Delivery & setup" },
    { src: "assets/images/realisations/real-12.svg", cat: "inter", fr: "Abomey → Cotonou",                          en: "Abomey → Cotonou" }
  ],

  /* ---- Vidéos : 4 clips ----
     src    : chemin du .mp4 (laisser "" tant que la vidéo
              n'est pas prête : un cartel « à ajouter » s'affiche)
     poster : image de couverture                                         */
  videos: [
    { src: "", poster: "assets/images/realisations/vid-01.svg", cat: "video", fr: "Chargement express — plan large",     en: "Express loading — wide shot" },
    { src: "", poster: "assets/images/realisations/vid-02.svg", cat: "video", fr: "Emballage & calage en action",         en: "Packing & padding in action" },
    { src: "", poster: "assets/images/realisations/vid-03.svg", cat: "video", fr: "Déchargement & installation",          en: "Unloading & setup" },
    { src: "", poster: "assets/images/realisations/vid-04.svg", cat: "video", fr: "Retour client après déménagement",     en: "Client feedback after the move" }
  ],

  /* ---- Filtres de la galerie (ordre d'affichage) ---- */
  filters: [
    { id: "all",    fr: "Tout",                     en: "All" },
    { id: "res",    fr: "Résidentiel",              en: "Residential" },
    { id: "bur",    fr: "Bureaux & commerces",      en: "Offices & shops" },
    { id: "emb",    fr: "Emballage & manutention",  en: "Packing & handling" },
    { id: "inter",  fr: "Interurbain",              en: "Inter-city" },
    { id: "video",  fr: "Vidéos",                   en: "Videos" }
  ],

  /* ---- Avis clients : 6 exemples À REMPLACER ----
     ⚠️ EXEMPLES de présentation uniquement : tant qu'ils ne sont
     pas remplacés par de vrais avis autorisés, gardez
     DRAFT_MODE: true. Remplacez aussi les dates « Exemple — mois
     X » par de vraies dates (ex. « 12/10/2026 »).
     name : prénom + initiale (jamais de numéro ni d'adresse)
     svc  : libellé du service réalisé                                */
  avis: [
    {
      name: "Aïcha K.", place: "Godomey", date: "Exemple — mois 1",
      svc: { fr: "Villa 4 pièces · Cotonou → Godomey", en: "4-bedroom villa · Cotonou → Godomey" },
      fr: "Équipe arrivée à l'heure, tout a été emballé puis compté avec moi à l'arrivée. Rien ne manque. Le suivi WhatsApp entre le départ et l'arrivée, c'est vraiment rassurant.",
      en: "The crew arrived on time, everything was packed and then counted with me on arrival. Nothing is missing. The WhatsApp updates between departure and arrival are really reassuring."
    },
    {
      name: "Marc-A.", place: "Cotonou", date: "Exemple — mois 1",
      svc: { fr: "Appartement 2 pièces · Fidjrossè", en: "2-room apartment · Fidjrossè" },
      fr: "Devis reçu en quelques minutes sur WhatsApp, montant confirmé avant le jour J — aucun supplément surprise. Les meubles étaient calés et protégés comme des objets précieux.",
      en: "Quote received within minutes on WhatsApp, amount confirmed before moving day — no surprise extra charges. The furniture was padded and protected like precious objects."
    },
    {
      name: "Fatou & Jean", place: "Abomey-Calavi", date: "Exemple — mois 2",
      svc: { fr: "Emballage complet + déballage", en: "Full packing + unpacking" },
      fr: "On n'a rien eu à faire : cartons, vaisselle, lit démonté et remonté. Le soir même on dormait chez nous. Merci à toute l'équipe pour la gentillesse.",
      en: "We had nothing to do: boxes, dishes, bed taken apart and reassembled. That same evening we were sleeping in our home. Thanks to the whole team for their kindness."
    },
    {
      name: "Rodrigue A.", place: "Porto-Novo", date: "Exemple — mois 2",
      svc: { fr: "Interurbain · Cotonou → Porto-Novo", en: "Inter-city · Cotonou → Porto-Novo" },
      fr: "Camion dédié, départ et arrivée prévenus par message. Frigo et télé arrivés sans une rayure. Prix respecté au franc près.",
      en: "Dedicated truck, departure and arrival announced by message. Fridge and TV arrived without a scratch. Price respected to the franc."
    },
    {
      name: "Sarita O.", place: "Cotonou", date: "Exemple — mois 3",
      svc: { fr: "Studio étudiant · Calavi", en: "Student studio · Calavi" },
      fr: "Petit budget, traitement sérieux : c'est ce qui m'a frappée. Le déménagement a pris la matinée et chaque carton était à la bonne pièce.",
      en: "Small budget, serious treatment: that's what struck me. The move took the morning and every box ended up in the right room."
    },
    {
      name: "Karim D.", place: "Parakou", date: "Exemple — mois 3",
      svc: { fr: "Interurbain · Cotonou → Parakou", en: "Inter-city · Cotonou → Parakou" },
      fr: "Un déménagement Cotonou–Parakou sans stress, ça existe. Inventaire photo au départ, même inventaire à l'arrivée, et une vraie personne joignable pendant tout le trajet.",
      en: "A stress-free Cotonou–Parakou move does exist. Photo inventory at departure, same inventory on arrival, and a real person reachable the whole way."
    }
  ],

  /* Note affichée sous les avis (règles de publication).
     ⚠️ Ne publier cette phrase que si elle est VRAIE chez DEC :
     avis recueillis avec l'accord des clients, prénom +
     initiale uniquement.                                       */
  avisNote: {
    fr: "Chaque avis est publié avec l'accord du client : prénom et initiale uniquement, jamais de numéro de téléphone ni d'adresse complète. Vous aussi, partagez votre retour après votre déménagement — il nous aide à progresser et rassure les futurs clients.",
    en: "Every review is published with the client's consent: first name and initial only, never a phone number or full address. You too can share your feedback after your move — it helps us improve and reassures future clients."
  }
};
