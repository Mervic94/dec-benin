/* ============================================================
   DEC — DONNÉES « NOS RÉALISATIONS & AVIS CLIENTS »
   realisations-data.js v2.0 (avis réels + système d'avis)

   ⚠️⚠️⚠️  À LIRE AVANT PUBLICATION  ⚠️⚠️⚠️
   TOUT le contenu de cette page se règle ICI, dans ce fichier.
   DRAFT_MODE contrôle l'affichage du bandeau « page en
   préparation » : true = bandeau visible, false = bandeau masqué.

   ── AVIS CLIENTS (v2.0) ────────────────────────────────────
   • Les 6 avis ci-dessous sont de VRAIS retours clients fournis
     par DEC (2017 → 2025). Ils s'affichent même sans backend :
     c'est le contenu de réserve (fallback) de la page.
   • Avec le backend Vercel (dec-benin-backend), les NOUVEAUX
     avis arrivent automatiquement : après chaque déménagement
     terminé, l'espace client propose au client de noter DEC
     (1–5 étoiles) + texte ≤ 400 caractères + prénom/initiale.
     Publication automatique après validation du ticket.
     API : GET/POST /api/avis (voir README du backend).
   • Réserve : la page realisations.html affiche les 6 avis les
     plus récents ; la page avis.html liste tout (jusqu'à 1000).
     Au 1001ᵉ avis, le plus ancien sort du registre et est
     archivé automatiquement en CSV (table avis_archive +
     export /api/avis/export, côté backend).
   • Moyenne d'étoiles : affichée seulement à partir de 10 avis
     notés (ANTÉRIEUREMENT : jamais inventée — les 6 avis de
     réserve n'ont pas de note, ils s'affichent sans étoiles).

   ── VIDÉOS : LA RÈGLE À CONNAÎTRE ──────────────────────────
   Déposer un fichier .mp4 dans le dossier NE SUFFIT PAS :
   il faut AUSSI écrire son chemin dans `src` ci-dessous.
   Procédure pour chaque vidéo :
     1. Enregistrez votre clip au format MP4 (H.264 + AAC),
        1080p maximum, idéalement < 30 Mo, 15–45 secondes.
        (Un .mov de iPhone ou un .webm ne se lit pas partout :
         convertissez-le en MP4 avant de l'envoyer.)
     2. Déposez-le dans  assets/images/realisations/
        en le nommant  vid-01.mp4 … vid-04.mp4
        (ou gardez votre nom, mais alors changez `src` ci-dessous).
     3. Vérifiez sur la page /check-medias.html (outil inclus,
        à supprimer avant la mise en vente du site).

   ── COMMENT REMPLIR LE RESTE ───────────────────────────────
   1. PHOTOS  : déposez vos vraies photos dans
        assets/images/realisations/
      puis remplacez le chemin "…/real-01.svg" par votre fichier
      (ex. "…/real-01.jpg") dans la liste `gallery` ci-dessous.
      ⚠️ Si vos vraies photos sont DÉJÀ en ligne avec vos propres
      noms de fichiers, GARDEZ vos chemins dans `gallery` :
      ne modifiez pas ce bloc en recopiant ce fichier.
   2. Chiffres : ajustez `stats` ci-dessous.

   ── COHÉRENCE DES CHIFFRES (IMPORTANT) ──────────────────────
   Chiffres RÉELS confirmés par DEC (2026) : 1500+ déménagements
   · 85 % de clients satisfaits · 10+ ans d'expérience · réponse
   sous 24 h. Ces chiffres figurent sur LA PAGE D'ACCUEIL et
   ICI : gardez-les IDENTIQUES des deux côtés. Un écart entre
   les pages détruit la confiance (et fait chuter la valeur
   perçue du business lors de la vente).

   ── RAPPEL CONFORMITÉ (APDP — Bénin) ───────────────────────
   Un faux avis client présenté comme réel = pratique
   commerciale trompeuse, surtout dans une perspective de
   vente du business. Ne publiez QUE des avis authentiques,
   avec l'accord de leurs auteurs.
   ============================================================ */

window.DEC_REALISATIONS = {

  /* true  = bandeau « page en préparation » affiché + badges
            « Exemple » sur les avis (mode brouillon).
     false = bandeau masqué : les données ci-dessous sont réelles
     (avis fournis par DEC) — le site doit être à false. */
  DRAFT_MODE: false,

  /* ---- Chiffres affichés (RÉELS DEC 2026 — alignés sur l'accueil) ---- */
  stats: [
    { n: 1500, suffix: "+",  fr: "déménagements réalisés",      en: "moves completed" },
    { n: 85,   suffix: "%",  fr: "de clients satisfaits",       en: "satisfied clients" },
    { n: 10,   suffix: "+",  fr: "années d'expérience",         en: "years of experience" },
    { n: 24,   suffix: "h",  fr: "de réponse garantie",         en: "guaranteed reply" }
  ],

  /* Badge au-dessus de la section avis.
     SANS backend : `count` = nombre d'avis de réserve affichés.
     AVEC backend : realisations.js remplace ce badge par les
     chiffres réels de l'API (total + moyenne dès 10 avis notés).
     `note` reste volontairement ABSENT : pas de moyenne tant que
     l'API n'en fournit pas une (on n'invente jamais une note). */
  avisBadge: { count: 6 },

  /* ---- Galerie : 12 photos RÉELLES de DEC ----
     cat : "res" | "bur" | "emb" | "inter"
     Fichiers : assets/images/realisations/real-01.jpg … real-12.jpg
     (photos réelles fournies par DEC, intégrées le 12/12/2026). */
  gallery: [
    { src: "assets/images/realisations/real-01.jpg", cat: "res",   fr: "Villa 4 pièces — Fidjrossè",                en: "4-bedroom villa — Fidjrossè" },
    { src: "assets/images/realisations/real-02.jpg", cat: "res",   fr: "Appartement 2–3 pièces — Calavi",           en: "2–3 room apartment — Calavi" },
    { src: "assets/images/realisations/real-03.jpg", cat: "res",   fr: "Chargement camion dédié",                   en: "Loading the dedicated truck" },
    { src: "assets/images/realisations/real-04.jpg", cat: "bur",   fr: "Transfert de bureau — Cotonou centre",      en: "Office relocation — downtown Cotonou" },
    { src: "assets/images/realisations/real-05.jpg", cat: "bur",   fr: "Commerce & stock — déménagement pro",       en: "Shop & stock — business move" },
    { src: "assets/images/realisations/real-06.jpg", cat: "emb",   fr: "Manutention spécialisée — objet encombrant", en: "Specialized handling — bulky item" },
    { src: "assets/images/realisations/real-07.jpg", cat: "emb",   fr: "Calage & protection des meubles",           en: "Padding & furniture protection" },
    { src: "assets/images/realisations/real-08.jpg", cat: "emb",   fr: "Montage de meubles à l'arrivée",            en: "Furniture assembly on arrival" },
    { src: "assets/images/realisations/real-09.jpg", cat: "inter", fr: "Cotonou → Parakou",                         en: "Cotonou → Parakou" },
    { src: "assets/images/realisations/real-10.jpg", cat: "inter", fr: "Cotonou → Porto-Novo",                      en: "Cotonou → Porto-Novo" },
    { src: "assets/images/realisations/real-11.jpg", cat: "res",   fr: "Livraison & installation",                  en: "Delivery & setup" },
    { src: "assets/images/realisations/real-12.jpg", cat: "inter", fr: "Abomey → Cotonou",                          en: "Abomey → Cotonou" }
  ],

  /* ---- Vidéos : 4 clips (src RENSEIGNÉS) ----
     src    : chemin du fichier vidéo. Laisser "" seulement si la
              vidéo n'existe pas encore : la page affiche alors le
              cartel « Vidéo à ajouter » au lieu du lecteur.
     poster : image de couverture affichée avant la lecture.
     Formats acceptés par le lecteur : .mp4 (recommandé, H.264 +
     AAC — lisible partout), .webm et .mov en dépannage (le .mov
     n'est pas lu par tous les navigateurs Android). */
  videos: [
    { src: "assets/images/realisations/vid-01.mp4", poster: "assets/images/realisations/vid-01.jpg", cat: "video", fr: "Chargement express — plan large",     en: "Express loading — wide shot" },
    { src: "assets/images/realisations/vid-02.mp4", poster: "assets/images/realisations/vid-02.jpg", cat: "video", fr: "Emballage & calage en action",         en: "Packing & padding in action" },
    { src: "assets/images/realisations/vid-03.mp4", poster: "assets/images/realisations/vid-03.jpg", cat: "video", fr: "Déchargement & installation",          en: "Unloading & setup" },
    { src: "assets/images/realisations/vid-04.mp4", poster: "assets/images/realisations/vid-04.jpg", cat: "video", fr: "Retour client après déménagement",     en: "Client feedback after the move" }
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

  /* ---- Avis clients : 6 avis RÉELS fournis par DEC ----
     Champs :
       name : nom affiché (prénom + initiale — jamais de numéro)
       place : lieu (optionnel, uniquement si DEC l'a fourni)
       date : libellé affiché tel quel (ex. « Octobre 2017 »)
       note : 1–5 (optionnel — SEULEMENT si le client a donné une
              note ; les avis de réserve n'en ont pas, la page
              les affiche sans étoiles. Ne JAMAIS en inventer.)
       fr   : citation EXACTE du client — on ne traduit pas la
              citation en anglais : elle reste en français même
              en mode EN (les mots du client ne s'inventent pas).
     Ordre : du plus récent au plus ancien. */
  avis: [
    {
      name: "Nonvidé S.", place: "", date: "Août 2025",
      fr: "Chargement rapide, manutention prudente et installation impeccable à l'arrivée."
    },
    {
      name: "Raoul A.", place: "", date: "Mars 2024",
      fr: "Devis clair, délais respectés et personnel sérieux. Je recommande DEC."
    },
    {
      name: "Antoinette D.", place: "", date: "Décembre 2020",
      fr: "Tout s'est fait dans le calme et avec méthode. J'ai été bien accompagnée."
    },
    {
      name: "Marie-Madeleine S.", place: "", date: "Juin 2019",
      fr: "Accueil courtois, explications claires et équipe respectueuse de ma maison."
    },
    {
      name: "Alexia G.", place: "Calavi", date: "2018",
      fr: "Emballage très soigné, surtout pour les objets fragiles. Un vrai travail de professionnels."
    },
    {
      name: "Rodrigue S.", place: "", date: "Octobre 2017",
      fr: "Équipe ponctuelle et organisée. Mes meubles sont arrivés en parfait état."
    }
  ],

  /* Note affichée sous les avis (règles de publication).
     ⚠️ VRAI chez DEC : avis recueillis avec l'accord des clients,
     prénom + initiale uniquement. Les NOUVEAUX avis laissés via
     l'espace client sont publiés avec le consentement coché par
     l'auteur lui-même (formulaire du système d'avis).            */
  avisNote: {
    fr: "Chaque avis est publié avec l'accord du client : prénom et initiale uniquement, jamais de numéro de téléphone ni d'adresse complète. Vous aussi, partagez votre retour après votre déménagement — il nous aide à progresser et rassure les futurs clients.",
    en: "Every review is published with the client's consent: first name and initial only, never a phone number or full address. You too can share your feedback after your move — it helps us improve and reassures future clients."
  }
};
 too can share your feedback after your move — it helps us improve and reassures future clients."
  }
};
