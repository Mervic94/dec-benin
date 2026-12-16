/* ============================================================
   DEC — CONFIGURATION CENTRALE v5 (finale)
   Officiel : RCCM RB/ABC/22 A 40206 · IFU 0201910804130 ·
   Siège Ilot 292-J Togoudo 03 BP 1782 Jéricho (Abomey-Calavi) ·
   Tél. 01 66 35 55 09 / 01 95 40 99 95.
   Compte bancaire volontairement EXCLU (demande DEC).
   Cascade : 12 départements · 77 communes (liste DEC) ·
   arrondissements · quartier = texte libre.
   km = approximatifs depuis Cotonou — indicatif, à valider DEC.
   ============================================================ */
window.DEC_CONFIG = {

  contact: {
    phoneDisplay: "+229 01 66 35 55 09",
    phoneTel:     "+2290166355509",
    phone2Display:"+229 01 95 40 99 95",
    phone2Tel:    "+2290195409995",
    whatsapp:     "2290166355509",
    email:        "demenagementexpresscotonou@gmail.com",
    address:      "Ilot 292-J, Quartier Togoudo, 03 BP 1782 Jéricho, Abomey-Calavi, Bénin",
    social: {
      facebook: "https://www.facebook.com/demenagementexpresscotonou/",
      tiktok:   "https://www.tiktok.com/@demenagementexpress",
      linkedin: "https://linkedin.com/company/demenagement-express-cotonou",
      maps:     "https://maps.app.goo.gl/kM1ZKyeTqTg2Hdr96"
    },
    hours: { open: 7, close: 19, daysOff: [0] }
  },

  pricing: {
    currency: "FCFA",
    kmIncluded: 30,
    pricePerKm: 350,
    roundTo: 500,
    discountFlex: 0.15,
    borderFee: 75000,
    housing: [
      /* Grille tarifaire v1 — 9 presets (Lot 3) :
         étudiante → studio → app1ch → app2ch → app3ch → villa → duplex → bureau → commerce.
         Prix FCFA, baseht, arrondi final à 500 FCFA (roundTo ci-dessus).
         Volumes cibles DEC (à confirmer sur 5 devis réels par preset). */
      { id:"etudiant",  label:"Étudiant",                   labelEn:"Student room",               vol:"≈ 4 m³",  base:18000  },
      { id:"studio",    label:"Studio",                     labelEn:"Studio",                     vol:"≈ 6 m³",  base:25000  },
      { id:"app1ch",    label:"Appartement 1 chambre",      labelEn:"1-bedroom apartment",        vol:"≈ 9 m³",  base:40000  },
      { id:"app2ch",    label:"Appartement 2 chambres",     labelEn:"2-bedroom apartment",        vol:"≈ 14 m³", base:60000  },
      { id:"app3ch",    label:"Appartement 3 chambres",     labelEn:"3-bedroom apartment",        vol:"≈ 18 m³", base:75000  },
      { id:"villa",     label:"Villa",                      labelEn:"Villa",                      vol:"≈ 20 m³", base:95000  },
      { id:"duplex",    label:"Duplex",                     labelEn:"Duplex",                     vol:"≈ 26 m³", base:120000 },
      { id:"bureau",    label:"Bureau / Entreprise",        labelEn:"Office / Business",          vol:"≈ 30 m³", base:150000 },
      { id:"commerce",  label:"Commerce / Local pro",       labelEn:"Shop / Pro premises",        vol:"≈ 45 m³", base:220000 }
    ],
    options: [
      { id:"packing",     price:15000, name:"Emballage complet",     nameEn:"Full packing" },
      { id:"stairs",      price:10000, name:"Étage sans ascenseur",  nameEn:"Stairs, no lift" },
      { id:"unpack",      price:8000,  name:"Déballage & rangement", nameEn:"Unpacking & setup" },
      { id:"storage",     price:25000, name:"Garde-meuble 1 mois",   nameEn:"Storage, 1 month" },
      { id:"assurance",   price:20000, name:"Assurance tous risques", nameEn:"Full insurance coverage" },
      { id:"manutention", price:30000, name:"Manutention spécialisée (piano, coffre-fort, objets fragiles)", nameEn:"Specialized handling (piano, safe, fragile items)" }
    ],