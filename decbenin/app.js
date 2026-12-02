/* ============================================================
   DEC — Déménagement Express Cotonou · Estimateur de devis
   Fichier : app.js (logique complète de l'application)
   Données géographiques : geo.json (15 pays de la CEDEAO,
   Bénin sélectionné par défaut).
   Officiel : RCCM RB/ABC/22 A 40206 · IFU 0201910804130
   WhatsApp : +229 01 66 35 55 09 (2290166355509)
   ============================================================ */
"use strict";

/* =====================================================================
   CONFIGURATION — À MODIFIER ICI
   ===================================================================== */
const CONFIG = {
  COMPANY_NAME: "DEC — Déménagement Express Cotonou", // Nom affiché (ticket, WhatsApp)
  BRAND_SHORT: "DEC",
  WHATSAPP_PHONE: "2290166355509",   // WhatsApp DEC (format international sans +)
  CURRENCY: "F CFA",
  BASE_FEE: 25000,             // Prise en charge (équipe + camion)
  RATE_PER_M3: 3500,           // Prix par m³ de volume inventorié
  RATE_PER_KM: 350,            // Tarif kilométrique officiel DEC
  FREE_KM: 30,                 // Kilomètres inclus (officiel DEC)
  ROUND_TO: 500,               // Arrondi du total (officiel DEC)
  BORDER_FEE: 75000,           // Formalités frontalières (officiel DEC, hors Bénin)
  FLOOR_NO_LIFT: 3000,         // Supplément par étage SANS ascenseur (par bâtiment)
  FLOOR_WITH_LIFT: 800,        // Supplément par étage AVEC ascenseur (manutention réduite)
  OPT_PACK_PER_M3: 900,        // Emballage complet
  OPT_FRAGILE: 6000,           // Objets fragiles
  OPT_DISMOUNT: 12000,         // Démontage / remontage
  OPT_LIFT_TRUCK: 35000,       // Monte-meuble
  OPT_FLOOR_PROTECT: 5000,     // Protection sols
  OPT_STORAGE_PER_MONTH: 15000,// Garde-meuble par mois
  URGENT_DAYS: 7,              // Délai considéré urgent
  URGENT_PCT: 0.15,            // Majoration urgence
  WEEKEND_PCT: 0.10,           // Majoration samedi / dimanche
  FLEX_PCT: 0.04,              // Remise flexibilité (±5 jours ou flexible)
  RANGE_MIN: 0.92,             // Borne basse de la fourchette
  RANGE_MAX: 1.12,             // Borne haute de la fourchette
  CONTACT: {
    telDisplay: "+229 01 66 35 55 09",
    telHref: "+2290166355509",
    tel2Display: "+229 01 95 40 99 95",
    tel2Href: "+2290195409995",
    email: "demenagementexpresscotonou@gmail.com",
    address: "Ilot 292-J, Quartier Togoudo, 03 BP 1782 Jéricho, Abomey-Calavi, Bénin",
    hours: "Lun–Sam · 7h–19h · Dim : urgences",
    site: "https://decbenin.netlify.app",
    rccm: "RB/ABC/22 A 40206",
    ifu: "0201910804130",
    facebook: "https://www.facebook.com/demenagementexpresscotonou/",
    tiktok: "https://www.tiktok.com/@demenagementexpress",
    linkedin: "https://linkedin.com/company/demenagement-express-cotonou"
  }
};

/* =====================================================================
   CASCADE GÉOGRAPHIQUE — 15 pays de la CEDEAO (Bénin par défaut).
   Les données sont chargées depuis geo.json (fetch) au démarrage.
   Coordonnées : centres approximatifs ; l'utilisateur peut déplacer
   le repère sur la carte pour préciser son adresse exacte.
   ===================================================================== */
let GEO = null;
let DEFAULT_COUNTRY = "Bénin";

/* =====================================================================
   INVENTAIRE — pièces, articles et volumes unitaires (m³)
   ===================================================================== */
const ROOMS = [
  { id:"salon",  name:"Salon" },
  { id:"ch1",    name:"Chambre 1" },
  { id:"ch2",    name:"Chambre 2" },
  { id:"ch3",    name:"Chambre 3" },
  { id:"cuisine",name:"Cuisine" },
  { id:"sdb",    name:"Salle de bain & WC" },
  { id:"bureau", name:"Bureau" },
  { id:"div",    name:"Divers & extérieur" }
];

const ITEMS = {
  salon:["canape2|Canapé 2 places|1.8","canape3|Canapé 3 places|2.4","fauteuil|Fauteuil|0.7","tbasse|Table basse|0.4","meubtv|Meuble TV|0.8","biblio|Bibliothèque|1.2","tapis|Tapis|0.3","tmanger|Table à manger|1.4","chaise|Chaise|0.15","tv|Téléviseur / écran|0.3","decor|Décorations & cadres|0.2"],
  chambre:["litdbl|Lit double|2.2","litsimp|Lit simple|1.2","arm2|Armoire 2 portes|2.5","arm3|Armoire 3 portes|3.5","commode|Commode|0.8","chevet|Table de chevet|0.3","matelas|Matelas|0.6","coiffeuse|Coiffeuse|0.5"],
  cuisine:["frigo|Réfrigérateur|1.2","congel|Congélateur|1.0","gaz|Cuisinière / gazinière|0.8","lave|Machine à laver|0.9","micro|Micro-ondes|0.15","tablec|Table de cuisine|0.8","cartvaiss|Cartons vaisselle|0.2"],
  sdb:["armtw|Armoire de toilette|0.3","cartprod|Cartons produits & linge|0.25"],
  bureau:["bureau|Bureau|1.2","chbur|Chaise de bureau|0.3","ordi|Ordinateur & électronique|0.2","impr|Imprimante|0.15","caisson|Caisson à roulettes|0.4","armbur|Armoire de bureau|1.5"],
  div:["cartdiv|Cartons divers|0.2","velo|Vélo|0.3","plante|Plante|0.3","ventilo|Ventilateur / climatiseur|0.4","piano|Piano|4.0","coffre|Coffre-fort|0.8"]
};

const ROOM_ITEMS = {
  salon: ITEMS.salon,
  ch1: ITEMS.chambre, ch2: ITEMS.chambre, ch3: ITEMS.chambre,
  cuisine: ITEMS.cuisine, sdb: ITEMS.sdb, bureau: ITEMS.bureau, div: ITEMS.div
};

/* Présélection des prestations : le logement choisi en A préremplit l'inventaire */
const PRESETS = {
  studio:{ salon:{canape2:1,tv:1,tbasse:1,decor:1}, ch1:{litdbl:1,arm2:1,chevet:1,matelas:1}, cuisine:{frigo:1,gaz:1,tablec:1,cartvaiss:2}, div:{ventilo:1,cartdiv:4} },
  t2:{ salon:{canape2:1,tv:1,tbasse:1,tmanger:1,chaise:4,decor:1}, ch1:{litdbl:1,arm2:1,chevet:1,matelas:1}, ch2:{litsimp:1,commode:1}, cuisine:{frigo:1,gaz:1,tablec:1,cartvaiss:3}, div:{ventilo:1,cartdiv:6} },
  t3:{ salon:{canape2:1,tv:1,tbasse:1,tmanger:1,chaise:4,meubtv:1,decor:1}, ch1:{litdbl:1,arm2:1,chevet:1,matelas:1}, ch2:{litsimp:1,commode:1}, ch3:{litdbl:1,arm3:1,chevet:1}, cuisine:{frigo:1,gaz:1,tablec:1,cartvaiss:3,micro:1}, sdb:{cartprod:2}, div:{ventilo:2,cartdiv:8} },
  t4:{ salon:{canape3:1,fauteuil:1,tv:1,tbasse:1,tmanger:1,chaise:6,meubtv:1,decor:1}, ch1:{litdbl:1,arm3:1,chevet:1,matelas:1}, ch2:{litdbl:1,arm2:1,chevet:1}, ch3:{litsimp:2,commode:1}, cuisine:{frigo:1,congel:1,gaz:1,lave:1,tablec:1,cartvaiss:4,micro:1}, sdb:{armtw:1,cartprod:3}, bureau:{bureau:1,chbur:1}, div:{velo:1,plante:2,ventilo:2,cartdiv:10} },
  t5:{ salon:{canape3:1,fauteuil:2,tv:1,tbasse:1,tmanger:1,chaise:6,meubtv:1,biblio:1,decor:1}, ch1:{litdbl:1,arm3:1,chevet:1,matelas:1,coiffeuse:1}, ch2:{litdbl:1,arm2:1,chevet:1}, ch3:{litsimp:2,commode:1}, ch4:{}, cuisine:{frigo:1,congel:1,gaz:1,lave:1,tablec:1,cartvaiss:5,micro:1}, sdb:{armtw:1,cartprod:4}, bureau:{bureau:1,chbur:1,armbur:1,impr:1,ordi:1}, div:{velo:1,plante:3,ventilo:3,coffre:1,cartdiv:14} },
  maison:{ salon:{canape3:1,canape2:1,fauteuil:2,tv:1,tbasse:1,tmanger:1,chaise:8,meubtv:1,biblio:1,tapis:1,decor:1}, ch1:{litdbl:1,arm3:1,chevet:1,matelas:1,coiffeuse:1}, ch2:{litdbl:1,arm2:1,chevet:1}, ch3:{litsimp:2,commode:1,arm2:1}, cuisine:{frigo:1,congel:1,gaz:1,lave:1,tablec:1,cartvaiss:6,micro:1}, sdb:{armtw:1,cartprod:4}, bureau:{bureau:2,chbur:2,armbur:1,impr:1,ordi:2,caisson:1}, div:{piano:1,velo:2,plante:4,ventilo:4,coffre:1,cartdiv:18} },
  bureau:{ salon:{tmanger:1,chaise:8}, bureau:{bureau:4,chbur:4,armbur:2,impr:2,ordi:4,caisson:2}, div:{cartdiv:12,coffre:1,ventilo:2} },
  partiel:{}
};

/* Libellés et volumes standards par type de logement */
const TYPES = {
  studio:{ label:"Studio / T1", m3:12 }, t2:{ label:"T2 / 2 pièces", m3:17 },
  t3:{ label:"T3 / 3 pièces", m3:25 }, t4:{ label:"T4 / 4 pièces", m3:30 },
  t5:{ label:"T5 et plus", m3:38 }, maison:{ label:"Maison / Villa", m3:48 },
  bureau:{ label:"Bureau / Local", m3:20 }, partiel:{ label:"Quelques objets", m3:6 }
};

/* =====================================================================
   ÉTAT DE L'APPLICATION
   ===================================================================== */
const LS_KEY = "estimateur_demenagement_v1";
const STEPS = [
  { id:"A", k:"A",  label:"Qu'est-ce qu'on déménage" },
  { id:"B", k:"B",  label:"Inventaire" },
  { id:"C", k:"C",  label:"Le trajet" },
  { id:"D", k:"D",  label:"Options" },
  { id:"E", k:"E",  label:"Vos délais" },
  { id:"T", k:"T",  label:"Ticket" },
  { id:"F", k:"02", label:"Finaliser" }
];
const SLOT_LABEL = { matin:"matin (7h–11h)", am:"après-midi (13h–17h)", jour:"journée entière" };
const FLEX_LABEL = { fixe:"date fixe", "2j":"± 2 jours", "5j":"± 5 jours", libre:"flexible" };

function defaultState(){
  return {
    step:"A",
    A:{ type:null, mode:null },
    B:{ inv:{}, custom:[], touched:false },
    C:{ from:{ country:DEFAULT_COUNTRY, city:"", commune:"", zone:"", lat:null, lng:null, gps:false },
        to:{ country:DEFAULT_COUNTRY, city:"", commune:"", zone:"", lat:null, lng:null, gps:false },
        km:null, min:null, src:null, geom:null },
    D:{ pack:false, fragile:false, dismount:false, lift:false, protect:false, storage:0 },
    E:{ date:"", slot:null, flex:null, note:"" },
    T:{ ref:null, savedAt:null },
    F:{ floorFrom:0, liftFrom:null, floorTo:0, liftTo:null, name:"", phone:"", agree:false }
  };
}
let state = null;
let restoreData = null;
const maps = { inited:false, from:null, to:null, route:null };
let routeTimer = null, toastTimer = null;

/* Table de correspondance article → volume */
const VOLMAP = {};
for (const [room, arr] of Object.entries(ROOM_ITEMS)){
  arr.forEach(s => { const [id,label,vol] = s.split("|"); VOLMAP[id] = { label, vol:parseFloat(vol), room }; });
}

/* =====================================================================
   UTILITAIRES
   ===================================================================== */
const $ = id => document.getElementById(id);
function esc(s){ return String(s ?? "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m])); }
function fmt(n){ return Math.round(n).toLocaleString("fr-FR") + " " + CONFIG.CURRENCY; }
function dec(n){ return String(n).replace(".", ","); }
function volTxt(v){ return dec(v.toFixed(1)) + " m³"; }
function fmtDateLong(iso){ try { return new Date(iso+"T00:00:00").toLocaleDateString("fr-FR",{weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"}); } catch(e){ return iso; } }
function fmtDT(iso){ try { return new Date(iso).toLocaleString("fr-FR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}); } catch(e){ return iso; } }
function floorTxt(n){ return n===0 ? "RDC" : (n===1 ? "1er étage" : n + "e étage"); }
function haversine(la1,lo1,la2,lo2){
  const R=6371, dLa=(la2-la1)*Math.PI/180, dLo=(lo2-lo1)*Math.PI/180;
  const a=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(la1*Math.PI/180)*Math.cos(la2*Math.PI/180)*Math.sin(dLo/2)*Math.sin(dLo/2);
  return 2*R*Math.asin(Math.sqrt(a));
}
function toast(msg){
  if (!msg) return;
  const t=$("toast"); t.textContent=msg; t.classList.add("on");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove("on"), 3400);
}
function genRef(){
  const d=new Date();
  const p="DEC-"+String(d.getFullYear()).slice(2)+String(d.getMonth()+1).padStart(2,"0")+String(d.getDate()).padStart(2,"0");
  return p+"-"+Math.random().toString(36).slice(2,6).toUpperCase();
}

/* =====================================================================
   VOLUME & CALCUL DU DEVIS
   ===================================================================== */
function invCount(){
  let n=0;
  for (const r of ROOMS){ const m=state.B.inv[r.id]||{}; for (const q of Object.values(m)) n+=q>0?q:0; }
  for (const c of state.B.custom) if (c.qty>0) n+=c.qty;
  return n;
}
function invVol(){
  let v=0;
  for (const r of ROOMS){ const m=state.B.inv[r.id]||{}; for (const [id,q] of Object.entries(m)) if (VOLMAP[id] && q>0) v+=VOLMAP[id].vol*q; }
  for (const c of state.B.custom) if (c.qty>0) v+=c.vol*c.qty;
  return Math.round(v*10)/10;
}
function currentVol(){
  if (state.A.mode==="detail") return invVol();
  if (state.A.mode==="standard" && state.A.type) return TYPES[state.A.type].m3;
  return 0;
}
function stairFor(floor, lift){
  if (!floor || floor<1) return 0;
  return floor * (lift==="oui" ? CONFIG.FLOOR_WITH_LIFT : CONFIG.FLOOR_NO_LIFT);
}
function isCrossBorder(){
  const f=state.C.from, t=state.C.to;
  return !!(f.city && t.city && f.country && t.country && f.country!==t.country);
}
function optionsList(){
  const o=[];
  if (state.D.pack) o.push("Emballage complet");
  if (state.D.fragile) o.push("Objets fragiles");
  if (state.D.dismount) o.push("Démontage / remontage");
  if (state.D.lift) o.push("Monte-meuble");
  if (state.D.protect) o.push("Protection sols");
  if (state.D.storage>0) o.push("Garde-meuble ("+state.D.storage+" mois)");
  return o;
}
function calc(){
  const c={ vol:currentVol(), km:state.C.km };
  const lines=[]; let sub=0;
  lines.push({ k:"Prise en charge", v:fmt(CONFIG.BASE_FEE) }); sub+=CONFIG.BASE_FEE;
  if (c.vol>0){ const v=c.vol*CONFIG.RATE_PER_M3; lines.push({ k:"Volume · "+dec(c.vol.toFixed(1))+" m³", v:fmt(v) }); sub+=v; }
  if (c.km!=null){
    const bill=Math.max(0, c.km-CONFIG.FREE_KM); const d=bill*CONFIG.RATE_PER_KM;
    if (d>0){ lines.push({ k:"Distance · "+dec(c.km.toFixed(1))+" km ("+CONFIG.FREE_KM+" km inclus)", v:fmt(d) }); sub+=d; }
    else lines.push({ k:"Distance · "+dec(c.km.toFixed(1))+" km", v:"inclus" });
  }
  if (isCrossBorder()){ lines.push({ k:"Formalités frontalières (sortie du Bénin)", v:fmt(CONFIG.BORDER_FEE) }); sub+=CONFIG.BORDER_FEE; }
  let opt=0;
  if (state.D.pack && c.vol>0) opt+=c.vol*CONFIG.OPT_PACK_PER_M3;
  if (state.D.fragile) opt+=CONFIG.OPT_FRAGILE;
  if (state.D.dismount) opt+=CONFIG.OPT_DISMOUNT;
  if (state.D.lift) opt+=CONFIG.OPT_LIFT_TRUCK;
  if (state.D.protect) opt+=CONFIG.OPT_FLOOR_PROTECT;
  if (state.D.storage>0) opt+=state.D.storage*CONFIG.OPT_STORAGE_PER_MONTH;
  if (opt>0){ lines.push({ k:"Options", v:fmt(opt) }); sub+=opt; }
  const sF=stairFor(state.F.floorFrom, state.F.liftFrom), sT=stairFor(state.F.floorTo, state.F.liftTo);
  if (sF+sT>0){ lines.push({ k:"Portage par étages", v:fmt(sF+sT) }); sub+=sF+sT; }
  let pct=0; const mods=[];
  if (state.E.date){
    const d=new Date(state.E.date+"T00:00:00"); const today=new Date(); today.setHours(0,0,0,0);
    const days=Math.round((d-today)/86400000);
    if (days>=0 && days<CONFIG.URGENT_DAYS){ pct+=CONFIG.URGENT_PCT; mods.push("délai urgent +"+Math.round(CONFIG.URGENT_PCT*100)+"%"); }
    if (d.getDay()===0||d.getDay()===6){ pct+=CONFIG.WEEKEND_PCT; mods.push("week-end +"+Math.round(CONFIG.WEEKEND_PCT*100)+"%"); }
  }
  if (state.E.flex==="5j"||state.E.flex==="libre"){ pct-=CONFIG.FLEX_PCT; mods.push("flexibilité −"+Math.round(CONFIG.FLEX_PCT*100)+"%"); }
  const before=sub;
  const total=Math.max(0, Math.round(sub*(1+pct)/CONFIG.ROUND_TO)*CONFIG.ROUND_TO);
  if (mods.length) lines.push({ k:"Ajustement délais ("+mods.join(", ")+")", v:(total>=before?"+":"−")+fmt(Math.abs(total-before)) });
  c.lines=lines; c.total=total;
  c.min=Math.round(total*CONFIG.RANGE_MIN); c.max=Math.round(total*CONFIG.RANGE_MAX);
  c.stair=sF+sT;
  return c;
}

/* =====================================================================
   NAVIGATION (stepper + écrans)
   ===================================================================== */
function stepCompleted(id){
  switch(id){
    case "A": return !!state.A.type && !!state.A.mode;
    case "B": return state.A.mode==="standard" || invCount()>0;
    case "C": return !!state.C.from.city && state.C.from.lat!=null && !!state.C.to.city && state.C.to.lat!=null;
    case "D": return optionsList().length>0;
    case "E": return !!state.E.date;
    case "T": return completeSteps();
    case "F": return completeSteps() && !!state.F.agree;
  }
  return false;
}
function completeSteps(){ return stepCompleted("A") && stepCompleted("C") && stepCompleted("E"); }
function stepUnlocked(id){
  if (id==="A") return true;
  if (["B","C","D","E"].includes(id)) return stepCompleted("A");
  return completeSteps();
}
function renderStepper(){
  const el=$("stepper"); el.innerHTML="";
  STEPS.forEach(s=>{
    const b=document.createElement("button");
    const done=stepCompleted(s.id), unlocked=stepUnlocked(s.id);
    b.className="chip"+(state.step===s.id?" active":"")+((done&&state.step!==s.id)?" done":"")+(!unlocked?" locked":"");
    b.innerHTML=`<span class="k">${s.k}</span><span>${s.label}</span>`;
    b.addEventListener("click", ()=>{
      if (!unlocked){ toast("Complétez d'abord les étapes précédentes"); return; }
      showStep(s.id);
    });
    el.appendChild(b);
  });
}
function showStep(id){
  state.step=id;
  document.querySelectorAll("section.step").forEach(s=>s.classList.toggle("on", s.id==="step-"+id));
  if (id==="C") ensureMaps();
  if (id==="T") renderTicket();
  renderStepper();
  window.scrollTo({ top:0, behavior:"smooth" });
}

/* =====================================================================
   ÉTAPE A — type de déménagement + option inventaire
   ===================================================================== */
function applyPreset(type, force){
  if (!type){ toast("Choisissez d'abord votre type de déménagement à l'étape A"); return; }
  if (!force && state.B.touched) return;
  const p=PRESETS[type]||{}; const inv={};
  for (const [room, items] of Object.entries(p)) if (items && Object.keys(items).length) inv[room]=Object.assign({}, items);
  state.B.inv=inv;
  if (force) state.B.touched=true;
  renderAll();
  if (force) toast("Inventaire prérempli selon votre logement — ajustez librement");
}

/* =====================================================================
   ÉTAPE B — inventaire par pièce
   ===================================================================== */
function itemRow(room, item, label, vol, q){
  return `<div class="item"><span class="lab">${esc(label)}</span><span class="uv">${dec(String(vol))} m³</span>`+
    `<span class="step-ctl${q?"":" empty"}">`+
    `<button data-act="minus" data-room="${room}" data-item="${item}" aria-label="Retirer">−</button>`+
    `<span class="q">${q}</span>`+
    `<button data-act="plus" data-room="${room}" data-item="${item}" aria-label="Ajouter">+</button></span></div>`;
}
function renderInv(){
  let html="";
  for (const room of ROOMS){
    const map=state.B.inv[room.id]||{}; let rv=0, cnt=0;
    for (const s of ROOM_ITEMS[room.id]){ const [id,,vol]=s.split("|"); const q=map[id]||0; rv+=(VOLMAP[id]?VOLMAP[id].vol:parseFloat(vol))*q; cnt+=q; }
    const rows=ROOM_ITEMS[room.id].map(s=>{ const [id,label,vol]=s.split("|"); return itemRow(room.id,id,label,parseFloat(vol),map[id]||0); }).join("");
    html+=`<details class="room"${cnt?" open":""}><summary><span>${esc(room.name)}</span><span class="rmeta"><span class="rn">${cnt} article${cnt>1?"s":""}</span><span class="rvol">${dec(rv.toFixed(1))} m³</span></span></summary><div>${rows}</div></details>`;
  }
  if (state.B.custom.length){
    const rows=state.B.custom.map((c,i)=>itemRow("custom", String(i), c.name, c.vol, c.qty)).join("");
    const cv=state.B.custom.reduce((a,c)=>a+c.vol*(c.qty>0?c.qty:0),0);
    html+=`<details class="room" open><summary><span>Articles personnalisés</span><span class="rmeta"><span class="rn">${state.B.custom.length}</span><span class="rvol">${dec(cv.toFixed(1))} m³</span></span></summary><div>${rows}</div></details>`;
  }
  $("invRooms").innerHTML=html;
  $("invTotal").textContent=volTxt(invVol());
  const n=invCount();
  $("invCount").textContent="— "+n+" article"+(n>1?"s":"");
}

/* =====================================================================
   ÉTAPE C — cascade géographique + cartes + OSRM
   ===================================================================== */
function countryCfg(name){ return GEO.countries[name] || null; }
function fillCountrySelect(sel){
  sel.innerHTML=GEO.order.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("");
}
function applyGeoLabels(side){
  const cfg=countryCfg(state.C[side].country)||countryCfg(DEFAULT_COUNTRY);
  $(side+"CityL").textContent=cfg.l1;
  $(side+"CommuneL").textContent=cfg.l2;
  $(side+"ZoneL").textContent=cfg.l3;
  $(side+"Zone").placeholder=cfg.zonePh;
}
function fillCitySelect(sel, country){
  const cfg=countryCfg(country)||countryCfg(DEFAULT_COUNTRY);
  sel.innerHTML=`<option value="">${esc(cfg.ph1)}</option>`+cfg.cities.map(c=>`<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("");
}
function fillFloors(sel){
  sel.innerHTML=Array.from({length:11},(_,i)=>`<option value="${i}">${i===0?"RDC (rez-de-chaussée)":(i===1?"1er étage":i+"e étage")}</option>`).join("");
}
function cityOf(st){
  const cfg=countryCfg(st.country);
  return cfg ? (cfg.cities.find(c=>c.name===st.city)||null) : null;
}
function communeOf(st){ const city=cityOf(st); return city&&city.communes ? city.communes.find(x=>x.name===st.commune)||null : null; }
function setDatalist(side){
  const st=state.C[side]; const cm=communeOf(st);
  const list=(cm&&cm.quartiers)?cm.quartiers:[];
  $(side+"ZL").innerHTML=list.map(q=>`<option value="${esc(q)}"></option>`).join("");
}
function setPoint(side, lat, lng, gps){
  const st=state.C[side];
  st.lat=(lat==null)?null:lat; st.lng=(lng==null)?null:lng;
  st.gps=!!gps;
  $(side+"Coord").textContent=(lat==null)?"Repère non défini":((gps?"GPS : ":"")+lat.toFixed(4)+", "+lng.toFixed(4));
  const m=maps[side];
  if (m&&m.marker){
    if (lat!=null){ m.marker.setLatLng([lat,lng]).setOpacity(1); m.map.setView([lat,lng],13); }
    else m.marker.setOpacity(0);
  }
  if (lat!=null){ scheduleRoute(); }
  renderRouteUI();
  renderAll();
}
function onCountryChange(side){
  const st=state.C[side];
  const name=$(side+"Country").value;
  if (!countryCfg(name) || name===st.country){ syncGeoUI(); return; }
  st.country=name;
  st.city=""; st.commune=""; st.zone=""; st.gps=false;
  applyGeoLabels(side);
  fillCitySelect($(side+"City"), name);
  $(side+"City").dataset.country=name;
  const cw=$(side+"CommuneW"), cs=$(side+"Commune");
  cw.hidden=true; cs.innerHTML=""; delete cs.dataset.city;
  setDatalist(side);
  setPoint(side, null, null, false);
  computeRoute();
}
function onCityChange(side){
  const st=state.C[side]; const name=$(side+"City").value;
  st.city=name; st.commune=""; st.zone=""; st.gps=false;
  const cfg=countryCfg(st.country);
  const city=cityOf(st);
  const cw=$(side+"CommuneW"), cs=$(side+"Commune");
  if (city&&city.communes){
    cw.hidden=false;
    cs.innerHTML=`<option value="">${esc(cfg.ph2)}</option>`+city.communes.map(cm=>`<option value="${esc(cm.name)}">${esc(cm.name)}</option>`).join("");
    cs.dataset.city=name;
  } else { cw.hidden=true; cs.innerHTML=""; delete cs.dataset.city; }
  $(side+"Zone").value="";
  setDatalist(side);
  setPoint(side, city&&city.lat!=null?city.lat:null, city&&city.lng!=null?city.lng:null, false);
}
function onCommuneChange(side){
  const st=state.C[side]; st.commune=$(side+"Commune").value; st.gps=false;
  const city=cityOf(st), cm=communeOf(st);
  setDatalist(side);
  setPoint(side, cm&&cm.lat!=null?cm.lat:(city&&city.lat!=null?city.lat:null), cm&&cm.lng!=null?cm.lng:(city&&city.lng!=null?city.lng:null), false);
}
function syncGeoUI(){
  ["from","to"].forEach(side=>{
    const st=state.C[side];
    const cfg=countryCfg(st.country)||countryCfg(DEFAULT_COUNTRY);
    const cw0=$(side+"Country");
    const wantC=GEO.countries[st.country]?st.country:DEFAULT_COUNTRY;
    if (cw0.value!==wantC) cw0.value=wantC;
    const cs=$(side+"City");
    if (cs.dataset.country!==st.country || !cs.options.length){
      fillCitySelect(cs, st.country);
      cs.dataset.country=st.country;
    }
    cs.value=st.city;
    applyGeoLabels(side);
    const city=cityOf(st), cm=communeOf(st);
    const cw=$(side+"CommuneW"), csel=$(side+"Commune");
    if (city&&city.communes){
      cw.hidden=false;
      if (!csel.options.length || csel.dataset.city!==st.city){
        csel.innerHTML=`<option value="">${esc(cfg.ph2)}</option>`+city.communes.map(x=>`<option value="${esc(x.name)}">${esc(x.name)}</option>`).join("");
        csel.dataset.city=st.city;
      }
      csel.value=st.commune;
    } else { cw.hidden=true; csel.innerHTML=""; delete csel.dataset.city; }
    $(side+"Zone").value=st.zone;
    setDatalist(side);
    $(side+"Coord").textContent=(st.lat==null)?"Repère non défini":((st.gps?"GPS : ":"")+st.lat.toFixed(4)+", "+st.lng.toFixed(4));
  });
}
function ensureMaps(){
  if (maps.inited){
    ["from","to","route"].forEach(k=>{ if (maps[k]&&maps[k].map) maps[k].map.invalidateSize(); });
    return;
  }
  maps.inited=true;
  if (!window.L){
    ["fromMap","toMap","routeMap"].forEach(id=>{
      const el=$(id); el.classList.add("fallback");
      el.innerHTML="Carte indisponible (service de cartes non chargé — vérifiez votre connexion). Les repères GPS et la distance restent utilisables.";
    });
    window.addEventListener("load", ()=>{ if (window.L){ maps.inited=false; ensureMaps(); } });
    return;
  }
  function mkSide(id, color, side){
    const map=L.map(id,{ scrollWheelZoom:false }).setView([9.2,-1.5],5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{ maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
    const marker=L.marker([5.36,-4.008],{ draggable:true, icon:pinIcon(color), opacity:0 }).addTo(map);
    marker.on("dragend", ()=>{ const p=marker.getLatLng(); setPoint(side,p.lat,p.lng,false); });
    map.on("click", e=>setPoint(side,e.latlng.lat,e.latlng.lng,false));
    return { map, marker, side };
  }
  maps.from=mkSide("fromMap","#E9A70C","from");
  maps.to=mkSide("toMap","#1C1412","to");
  const rmap=L.map("routeMap",{ scrollWheelZoom:false }).setView([9.2,-1.5],5);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{ maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(rmap);
  maps.route={ map:rmap, line:null, marks:null };
  ["from","to"].forEach(side=>{
    const st=state.C[side];
    if (st.lat!=null){ maps[side].marker.setLatLng([st.lat,st.lng]).setOpacity(1); maps[side].map.setView([st.lat,st.lng],13); }
  });
  if (state.C.geom) drawRoute(state.C.geom);
}
function pinIcon(color){
  return L.divIcon({ className:"", iconSize:[26,26], iconAnchor:[13,26],
    html:`<div style="width:24px;height:24px;border-radius:50% 50% 50% 0;background:${color};transform:rotate(-45deg);border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>` });
}
function drawRoute(coords){
  const r=maps.route;
  if (!r||!r.map) return;
  if (r.line){ try{ r.map.removeLayer(r.line); }catch(e){} r.line=null; }
  if (r.marks){ r.marks.forEach(m=>{ try{ r.map.removeLayer(m); }catch(e){} }); r.marks=null; }
  if (coords&&coords.length>1){
    const ll=coords.map(c=>[c[1],c[0]]);
    r.line=L.polyline(ll,{ color:"#8C1D18", weight:5, opacity:.8 }).addTo(r.map);
    r.marks=[
      L.circleMarker(ll[0],{ radius:7, color:"#E9A70C", fillColor:"#E9A70C", fillOpacity:1, weight:2 }).addTo(r.map),
      L.circleMarker(ll[ll.length-1],{ radius:7, color:"#1C1412", fillColor:"#1C1412", fillOpacity:1, weight:2 }).addTo(r.map)
    ];
    r.map.fitBounds(r.line.getBounds(), { padding:[24,24] });
  }
}
function scheduleRoute(){
  clearTimeout(routeTimer);
  routeTimer=setTimeout(computeRoute, 700);
}
async function computeRoute(){
  const f=state.C.from, t=state.C.to;
  if (f.lat==null||t.lat==null){ state.C.km=null; state.C.min=null; state.C.src=null; state.C.geom=null; renderRouteUI(); renderAll(); return; }
  renderRouteUI("calc");
  const straight=haversine(f.lat,f.lng,t.lat,t.lng);
  try{
    const url="https://router.project-osrm.org/route/v1/driving/"+f.lng+","+f.lat+";"+t.lng+","+t.lat+"?overview=simplified&geometries=geojson";
    const res=await fetch(url);
    const j=await res.json();
    if (!j || j.code!=="Ok" || !j.routes || !j.routes[0]) throw new Error("route indisponible");
    const r=j.routes[0];
    state.C.km=Math.round(r.distance/100)/10;
    state.C.min=Math.max(1, Math.round(r.duration/60));
    state.C.src="osrm";
    state.C.geom=r.geometry.coordinates;
    drawRoute(state.C.geom);
  }catch(e){
    state.C.km=Math.round(straight*1.25*10)/10;
    state.C.min=Math.max(1, Math.round(state.C.km/45*60));
    state.C.src="estim";
    state.C.geom=null;
    drawRoute(null);
  }
  renderRouteUI(); renderAll();
}
function renderRouteUI(state_){
  const srcEl=$("routeSrc"), infoEl=$("routeInfo"), rf=$("routeRefresh");
  const f=state.C.from, t=state.C.to;
  if (f.lat==null||t.lat==null){
    srcEl.textContent="En attente"; srcEl.className="bdg bdg-inf";
    infoEl.textContent="Sélectionnez le départ et l'arrivée"; rf.hidden=true; return;
  }
  if (state_==="calc" || state.C.km==null){
    srcEl.textContent="Calcul en cours…"; srcEl.className="bdg bdg-inf";
    infoEl.textContent="Calcul de la distance routière"; rf.hidden=true; return;
  }
  if (state.C.src==="osrm"){ srcEl.textContent="OSRM — distance routière réelle"; srcEl.className="bdg bdg-ok"; }
  else { srcEl.textContent="Estimation (à vol d'oiseau × 1,25)"; srcEl.className="bdg bdg-warn"; }
  infoEl.textContent=dec(state.C.km.toFixed(1))+" km · environ "+state.C.min+" min de route";
  rf.hidden=false;
}
function useGps(side){
  if (!navigator.geolocation){ toast("Géolocalisation indisponible sur cet appareil"); return; }
  toast("Localisation en cours…");
  navigator.geolocation.getCurrentPosition(
    pos=>{ setPoint(side,pos.coords.latitude,pos.coords.longitude,true); toast("Position GPS appliquée au "+(side==="from"?"départ":"à l'arrivée")); },
    ()=>toast("Impossible d'obtenir votre position (autorisation refusée ?)"),
    { enableHighAccuracy:true, timeout:8000 }
  );
}

/* =====================================================================
   ÉTAPES D & E
   ===================================================================== */
function renderBadges(){
  let h="";
  if (!state.E.date){ h=`<span class="bdg bdg-inf">Choisissez une date pour continuer</span>`; }
  else {
    const d=new Date(state.E.date+"T00:00:00"); const today=new Date(); today.setHours(0,0,0,0);
    const days=Math.round((d-today)/86400000);
    if (days<0) h+=`<span class="bdg bdg-warn">Date passée — choisissez une date à venir</span>`;
    else if (days<CONFIG.URGENT_DAYS) h+=`<span class="bdg bdg-warn">Délai urgent (dans ${days} jour${days>1?"s":""}) : +${Math.round(CONFIG.URGENT_PCT*100)}%</span>`;
    if (d.getDay()===0||d.getDay()===6) h+=`<span class="bdg bdg-warn">Week-end : +${Math.round(CONFIG.WEEKEND_PCT*100)}%</span>`;
    if (state.E.flex==="5j"||state.E.flex==="libre") h+=`<span class="bdg bdg-ok">Flexibilité : −${Math.round(CONFIG.FLEX_PCT*100)}% sur le tarif</span>`;
  }
  $("eBadges").innerHTML=h;
}

/* =====================================================================
   TICKET
   ===================================================================== */
function addr(side){
  const st=state.C[side];
  const parts=[st.city, st.commune, st.zone].filter(Boolean).join(" — ");
  const ctry=GEO.countries[st.country]?st.country:"";
  if (!parts) return ctry||"—";
  return ctry?parts+" · "+ctry:parts;
}
function renderTicket(){
  const c=calc();
  $("tkBrand").textContent=CONFIG.COMPANY_NAME;
  if (!state.T.ref) state.T.ref=genRef();
  $("ticketRef").textContent=state.T.ref;
  $("ticketDate").textContent="Édité le "+new Date().toLocaleDateString("fr-FR")+" à "+new Date().toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
  $("tkType").textContent=(state.A.type?TYPES[state.A.type].label:"—")+(state.A.mode==="detail"?" · inventaire détaillé":(state.A.mode==="standard"?" · estimation standard":""));
  const n=invCount();
  $("tkVol").textContent=(c.vol>0?volTxt(c.vol):"0,0 m³")+(state.A.mode==="detail"?" · "+n+" article"+(n>1?"s":""):"");
  $("tkFrom").textContent=addr("from")+(state.C.from.gps?" (GPS)":"");
  $("tkTo").textContent=addr("to")+(state.C.to.gps?" (GPS)":"");
  $("tkKm").textContent=(state.C.km!=null)?(dec(state.C.km.toFixed(1))+" km · ≈ "+state.C.min+" min"+(state.C.src==="estim"?" · estimé":" · OSRM")):"—";
  const o=optionsList();
  $("tkOpts").textContent=o.length?o.join(", "):"Aucune";
  $("tkWhen").textContent=state.E.date?(fmtDateLong(state.E.date)+(state.E.slot?" · "+SLOT_LABEL[state.E.slot]:"")+(state.E.flex?" · "+FLEX_LABEL[state.E.flex]:"")):"—";
  $("tkTotal").textContent=c.total>0?fmt(c.total):"—";
  $("tkRange").textContent=c.total>0?("Fourchette indicative : "+fmt(c.min)+" – "+fmt(c.max)):"";
  const warns=[];
  if (state.A.mode==="detail"&&n===0) warns.push("Votre inventaire est vide : ajoutez des articles (étape B) ou choisissez l'estimation standard (étape A).");
  if (!state.E.date) warns.push("Aucune date choisie : complétez l'étape E pour finaliser.");
  if (isCrossBorder()) warns.push("Déménagement international : forfait formalités frontalières inclus dans l'estimation. Les documents douaniers seront préparés par DEC.");
  if (!completeSteps()) warns.push("Étapes incomplètes : l'envoi WhatsApp restera bloqué tant que A, C et E ne sont pas complétées.");
  $("tkWarnings").innerHTML=warns.map(w=>`<li>${esc(w)}</li>`).join("");
}

/* =====================================================================
   PANNEAU LATÉRAL + BARRE MOBILE + GATING
   ===================================================================== */
function renderSide(){
  const c=calc();
  $("spLines").innerHTML=c.lines.map(l=>`<div class="sp-line"><span class="lk">${esc(l.k)}</span><span class="lv">${l.v}</span></div>`).join("");
  $("spTotal").textContent=c.total>0?fmt(c.total):"—";
  $("spRange").textContent=c.total>0?("Fourchette indicative : "+fmt(c.min)+" – "+fmt(c.max)):"";
  $("bbVol").textContent=c.vol>0?volTxt(c.vol):"—";
  $("bbKm").textContent=(c.km!=null)?dec(c.km.toFixed(1))+" km":"—";
  $("bbTotal").textContent=c.total>0?fmt(c.total):"—";
  const items=[
    ["A","Qu'est-ce qu'on déménage",false],["B","Inventaire",true],["C","Le trajet",false],["D","Options",true],["E","Vos délais",false],["F","(02) Finaliser",false]
  ];
  $("spProg").innerHTML=items.map(([k,lab,opt])=>{
    const done=stepCompleted(k);
    const cls=done?"ok":(opt?"opt":"miss");
    const dot=done?"✓":(opt?"·":k);
    const tip=(!done&&opt)?` title="Étape facultative"`:"";
    return `<li class="${cls}"${tip}><span class="dot">${dot}</span>${esc(lab)}${(!done&&opt)?" <span class=\"hint\">(facultatif)</span>":""}</li>`;
  }).join("");
}
function updateGating(){
  $("cNext").disabled=!stepCompleted("C");
  $("eToTicket").disabled=!completeSteps();
  $("tToFinal").disabled=!completeSteps();
}

/* =====================================================================
   ÉTAPE (02) — FINALISER + WHATSAPP
   ===================================================================== */
function renderFinal(){
  $("fFloorFrom").value=String(state.F.floorFrom);
  $("fFloorTo").value=String(state.F.floorTo);
  [["segLiftFrom",state.F.liftFrom],["segLiftTo",state.F.liftTo]].forEach(([id,val])=>{
    $(id).querySelectorAll("button").forEach(b=>{
      const on=b.dataset.v===val;
      b.classList.toggle("on",on);
      b.setAttribute("aria-pressed", on?"true":"false");
    });
  });
  $("fName").value=state.F.name;
  $("fPhone").value=state.F.phone;
  $("fAgree").checked=!!state.F.agree;
  $("agreeWrap").classList.toggle("checked",!!state.F.agree);
  $("waBtn").disabled=!state.F.agree;
  $("waNote").textContent=state.F.agree
    ? "Bouton activé : cliquez pour ouvrir WhatsApp avec le récapitulatif complet de votre demande."
    : "La case de confirmation doit être cochée pour activer ce bouton.";
  const sF=stairFor(state.F.floorFrom,state.F.liftFrom), sT=stairFor(state.F.floorTo,state.F.liftTo);
  const miss=(state.F.liftFrom==null||state.F.liftTo==null)?" (ascenseur non précisé compté sans ascenseur — choisissez Oui ou Non)":"";
  $("fStairHint").textContent=(sF+sT)>0
    ? "Supplément portage : départ "+fmt(sF)+" · arrivée "+fmt(sT)+" — total "+fmt(sF+sT)+miss
    : "Aucun supplément d'étage (RDC, ou ascenseur sélectionné)."+miss;
}
function buildMessage(){
  const c=calc();
  const L=[];
  L.push("*NOUVELLE DEMANDE DE DÉMÉNAGEMENT*");
  L.push("Référence : "+(state.T.ref||genRef()));
  L.push("");
  L.push("• Prestation : "+(state.A.type?TYPES[state.A.type].label:"—")+(state.A.mode==="detail"?" (inventaire détaillé)":(state.A.mode==="standard"?" (estimation standard)":"")));
  const n=invCount();
  L.push("• Volume estimé : "+(c.vol>0?volTxt(c.vol):"—")+(state.A.mode==="detail"?" ("+n+" articles)":""));
  L.push("• Départ : "+addr("from")+(state.C.from.lat!=null?" ["+state.C.from.lat.toFixed(4)+", "+state.C.from.lng.toFixed(4)+"]":""));
  L.push("• Arrivée : "+addr("to")+(state.C.to.lat!=null?" ["+state.C.to.lat.toFixed(4)+", "+state.C.to.lng.toFixed(4)+"]":""));
  if (state.C.km!=null) L.push("• Distance routière : "+dec(state.C.km.toFixed(1))+" km (≈ "+state.C.min+" min)"+(state.C.src==="estim"?" — estimée":" — OSRM"));
  if (isCrossBorder()) L.push("• Formalités frontalières : forfait "+fmt(CONFIG.BORDER_FEE)+" inclus (douane gérée par DEC)");
  L.push("• Accès départ : "+floorTxt(state.F.floorFrom)+", ascenseur : "+(state.F.liftFrom||"non précisé"));
  L.push("• Accès arrivée : "+floorTxt(state.F.floorTo)+", ascenseur : "+(state.F.liftTo||"non précisé"));
  const o=optionsList();
  if (o.length) L.push("• Options : "+o.join(", "));
  if (state.E.date) L.push("• Date souhaitée : "+fmtDateLong(state.E.date)+(state.E.slot?" · "+SLOT_LABEL[state.E.slot]:"")+(state.E.flex?" · "+FLEX_LABEL[state.E.flex]:""));
  if (state.E.note) L.push("• Précisions : "+state.E.note);
  L.push("");
  if (c.total>0) L.push("• Estimation indicative : "+fmt(c.total)+" (fourchette "+fmt(c.min)+" – "+fmt(c.max)+")");
  if (state.F.name) L.push("• Contact : "+state.F.name+(state.F.phone?" — "+state.F.phone:""));
  L.push("");
  L.push("Demande générée via l'estimateur de "+CONFIG.COMPANY_NAME+" — "+CONFIG.CONTACT.site);
  return L.join("\n");
}
function sendWhatsApp(){
  if (!completeSteps()){ toast("Complétez d'abord les étapes A, C et E (voir le ticket)"); return; }
  if (!state.F.name.trim()){ toast("Indiquez votre nom complet pour finaliser"); $("fName").focus(); return; }
  if (!state.T.ref) state.T.ref=genRef();
  const msg=buildMessage();
  const url="https://wa.me/"+CONFIG.WHATSAPP_PHONE+"?text="+encodeURIComponent(msg);
  const w=window.open(url,"_blank");
  toast("Demande complète prête : WhatsApp s'ouvre avec le récapitulatif — appuyez sur Envoyer.");
  $("waNote").textContent=w ? "Demande générée : vérifiez le message dans WhatsApp avant d'appuyer sur Envoyer." : "Si WhatsApp ne s'ouvre pas, autorisez les fenêtres pop-up puis réessayez.";
}

/* =====================================================================
   SAUVEGARDE / RESTAURATION
   ===================================================================== */
function normalize(s){
  const d=defaultState();
  ["A","B","C","D","E","T","F"].forEach(k=>{ if (s[k]&&typeof s[k]==="object") d[k]=Object.assign({}, d[k], s[k]); });
  d.step=(s.step&&STEPS.some(x=>x.id===s.step))?s.step:"A";
  if (!d.B.inv||typeof d.B.inv!=="object") d.B.inv={};
  if (!Array.isArray(d.B.custom)) d.B.custom=[];
  ["from","to"].forEach(side=>{
    const o=d.C[side]||{};
    const country=(o.country && GEO.countries[o.country]) ? o.country : (o.city ? "Côte d'Ivoire" : DEFAULT_COUNTRY);
    d.C[side]=Object.assign({ country, city:"",commune:"",zone:"",lat:null,lng:null,gps:false }, o, { country });
  });
  return d;
}
function updateSaveHint(){
  const el=$("saveHint");
  if (state.T.savedAt) el.textContent="Dernière sauvegarde : "+fmtDT(state.T.savedAt)+" — appuyez à nouveau sur « Sauvegarder ma sélection » pour actualiser.";
  else el.textContent="La sauvegarde conserve votre sélection sur cet appareil pour la reprendre plus tard. L'envoi WhatsApp se fait à l'étape (02), après avoir coché la case de confirmation.";
}
function saveSelection(){
  state.T.savedAt=new Date().toISOString();
  if (!state.T.ref) state.T.ref=genRef();
  try{
    localStorage.setItem(LS_KEY, JSON.stringify(state));
    toast("Sélection sauvegardée sur cet appareil");
  }catch(e){ toast("Sauvegarde impossible (stockage du navigateur indisponible)"); }
  updateSaveHint();
}

/* =====================================================================
   RENDU GLOBAL
   ===================================================================== */
function renderAll(){
  $("brandName").textContent=CONFIG.COMPANY_NAME;
  $("footBrand").textContent=CONFIG.COMPANY_NAME;
  $("tkBrand").textContent=CONFIG.COMPANY_NAME;
  document.querySelectorAll(".type-card").forEach(b=>b.classList.toggle("sel", b.dataset.type===state.A.type));
  $("invYes").classList.toggle("sel", state.A.mode==="detail");
  $("invNo").classList.toggle("sel", state.A.mode==="standard");
  $("aNext").disabled=!stepCompleted("A");
  $("aNextTxt").textContent=state.A.mode==="standard"?"Continuer vers le trajet":(state.A.mode==="detail"?"Continuer vers l'inventaire":"Continuer");
  $("aHint").textContent=!state.A.type
    ? "Sélectionnez un type de déménagement pour continuer."
    : !state.A.mode
      ? "Choisissez maintenant si vous faites votre inventaire."
      : (state.A.mode==="detail"
        ? "Étape B : vous ferez votre inventaire article par article."
        : "Volume estimé automatiquement à "+TYPES[state.A.type].m3+" m³ — l'étape B est facultative.");
  renderInv();
  syncGeoUI();
  $("optPack").classList.toggle("sel",state.D.pack); $("optPack").setAttribute("aria-checked",state.D.pack?"true":"false");
  $("optFragile").classList.toggle("sel",state.D.fragile); $("optFragile").setAttribute("aria-checked",state.D.fragile?"true":"false");
  $("optDismount").classList.toggle("sel",state.D.dismount); $("optDismount").setAttribute("aria-checked",state.D.dismount?"true":"false");
  $("optLift").classList.toggle("sel",state.D.lift); $("optLift").setAttribute("aria-checked",state.D.lift?"true":"false");
  $("optProtect").classList.toggle("sel",state.D.protect); $("optProtect").setAttribute("aria-checked",state.D.protect?"true":"false");
  $("optStorage").classList.toggle("sel",state.D.storage>0); $("optStorage").setAttribute("aria-checked",state.D.storage>0?"true":"false");
  $("optStorageMonths").value=String(state.D.storage);
  $("eDate").value=state.E.date;
  $("segSlot").querySelectorAll("button").forEach(b=>b.classList.toggle("on", b.dataset.v===state.E.slot));
  $("segFlex").querySelectorAll("button").forEach(b=>b.classList.toggle("on", b.dataset.v===state.E.flex));
  $("eNote").value=state.E.note;
  renderBadges();
  renderFinal();
  renderRouteUI();
  renderSide();
  updateGating();
  renderStepper();
  if (state.step==="T") renderTicket();
  updateSaveHint();
}

/* =====================================================================
   ÉVÉNEMENTS + INIT
   ===================================================================== */
function bindSeg(id, cb){
  $(id).addEventListener("click", e=>{ const b=e.target.closest("button[data-v]"); if (b) cb(b.dataset.v); });
}
function bindEvents(){
  /* A */
  $("typeGrid").addEventListener("click", e=>{
    const b=e.target.closest(".type-card"); if (!b) return;
    state.A.type=b.dataset.type;
    applyPreset(state.A.type,false);
    renderAll();
  });
  $("invYes").addEventListener("click", ()=>{ state.A.mode="detail"; if (state.A.type) applyPreset(state.A.type,false); renderAll(); });
  $("invNo").addEventListener("click", ()=>{ state.A.mode="standard"; renderAll(); });
  $("aNext").addEventListener("click", ()=>{ if (!stepCompleted("A")) return; showStep(state.A.mode==="detail"?"B":"C"); });
  /* B */
  $("invRooms").addEventListener("click", e=>{
    const b=e.target.closest("button[data-act]"); if (!b) return;
    const act=b.dataset.act, room=b.dataset.room, item=b.dataset.item;
    if (room==="custom"){
      const i=parseInt(item,10); const c=state.B.custom[i]; if (!c) return;
      if (act==="plus") c.qty++;
      else { c.qty--; if (c.qty<=0){ state.B.custom.splice(i,1); toast("Article retiré de l'inventaire"); } }
    } else {
      state.B.inv[room]=state.B.inv[room]||{};
      const cur=state.B.inv[room][item]||0;
      state.B.inv[room][item]=Math.max(0, cur+(act==="plus"?1:-1));
    }
    state.B.touched=true;
    renderInv(); renderSide(); updateGating(); renderStepper();
  });
  $("presetBtn").addEventListener("click", ()=>applyPreset(state.A.type,true));
  $("customAdd").addEventListener("click", ()=>{
    const name=$("customName").value.trim();
    const vol=parseFloat((""+$("customVol").value).replace(",","."));
    if (!name){ toast("Indiquez le nom de l'article"); $("customName").focus(); return; }
    if (!(vol>0)){ toast("Indiquez un volume en m³ supérieur à 0"); $("customVol").focus(); return; }
    state.B.custom.push({ name, vol, qty:1 });
    state.B.touched=true;
    $("customName").value=""; $("customVol").value="";
    renderInv(); renderSide(); toast("Article ajouté à l'inventaire");
  });
  $("bBack").addEventListener("click", ()=>showStep("A"));
  $("bNext").addEventListener("click", ()=>showStep("C"));
  /* C */
  ["from","to"].forEach(side=>{
    $(side+"Country").addEventListener("change", ()=>onCountryChange(side));
    $(side+"City").addEventListener("change", ()=>onCityChange(side));
    $(side+"Commune").addEventListener("change", ()=>onCommuneChange(side));
    $(side+"Zone").addEventListener("input", e=>{ state.C[side].zone=e.target.value; });
    $(side+"Gps").addEventListener("click", ()=>useGps(side));
  });
  $("routeRefresh").addEventListener("click", ()=>computeRoute());
  $("cBack").addEventListener("click", ()=>showStep("B"));
  $("cNext").addEventListener("click", ()=>{ if (!stepCompleted("C")) return; showStep("D"); });
  /* D */
  [["optPack","pack"],["optFragile","fragile"],["optDismount","dismount"],["optLift","lift"],["optProtect","protect"],["optStorage","storage"]].forEach(([id,key])=>{
    $(id).addEventListener("click", e=>{
      if (e.target.closest("select")) return;
      if (key==="storage") state.D.storage=state.D.storage>0?0:1;
      else state.D[key]=!state.D[key];
      renderAll();
    });
  });
  $("optStorageMonths").addEventListener("change", e=>{ state.D.storage=parseInt(e.target.value,10)||0; renderAll(); });
  $("dBack").addEventListener("click", ()=>showStep("C"));
  $("dNext").addEventListener("click", ()=>showStep("E"));
  /* E */
  $("eDate").addEventListener("change", e=>{ state.E.date=e.target.value; renderAll(); });
  bindSeg("segSlot", v=>{ state.E.slot=v; renderAll(); });
  bindSeg("segFlex", v=>{ state.E.flex=v; renderAll(); });
  $("eNote").addEventListener("input", e=>{ state.E.note=e.target.value; });
  $("eBack").addEventListener("click", ()=>showStep("D"));
  $("eToTicket").addEventListener("click", ()=>{ if (!completeSteps()) return; showStep("T"); });
  /* Ticket */
  $("saveSel").addEventListener("click", saveSelection);
  $("tToFinal").addEventListener("click", ()=>{ if (!completeSteps()) return; showStep("F"); });
  /* (02) Finaliser */
  $("fFloorFrom").addEventListener("change", e=>{ state.F.floorFrom=parseInt(e.target.value,10)||0; renderAll(); });
  $("fFloorTo").addEventListener("change", e=>{ state.F.floorTo=parseInt(e.target.value,10)||0; renderAll(); });
  bindSeg("segLiftFrom", v=>{ state.F.liftFrom=v; renderAll(); });
  bindSeg("segLiftTo", v=>{ state.F.liftTo=v; renderAll(); });
  $("fName").addEventListener("input", e=>{ state.F.name=e.target.value; });
  $("fPhone").addEventListener("input", e=>{ state.F.phone=e.target.value; });
  $("fAgree").addEventListener("change", e=>{ state.F.agree=e.target.checked; renderAll(); });
  $("waBtn").addEventListener("click", sendWhatsApp);
  $("fBack").addEventListener("click", ()=>showStep("T"));
  /* Reprise */
  $("restoreYes").addEventListener("click", ()=>{
    if (!restoreData) return;
    state=normalize(restoreData);
    $("restoreBanner").hidden=true;
    renderAll();
    showStep(state.step);
    toast("Sélection restaurée — reprenez où vous étiez");
  });
  $("restoreNo").addEventListener("click", ()=>{
    try{ localStorage.removeItem(LS_KEY); }catch(e){}
    $("restoreBanner").hidden=true;
    toast("Nouveau devis — la sauvegarde précédente a été ignorée");
  });
  /* Menu mobile (header DEC) */
  const burger=$("burger"), mnav=$("mobileNav");
  if (burger&&mnav){
    burger.addEventListener("click", ()=>{
      const open=burger.classList.toggle("open");
      mnav.classList.toggle("open", open);
      burger.setAttribute("aria-expanded", open?"true":"false");
    });
    mnav.querySelectorAll("a").forEach(a=>a.addEventListener("click", ()=>{
      mnav.classList.remove("open"); burger.classList.remove("open");
      burger.setAttribute("aria-expanded","false");
    }));
  }
  window.addEventListener("resize", ()=>{
    if (!maps.inited) return;
    setTimeout(()=>["from","to","route"].forEach(k=>{ if (maps[k]&&maps[k].map) maps[k].map.invalidateSize(); }),160);
  });
}

function injectContact(){
  const C=CONFIG.CONTACT;
  const set=(id, txt, attr, val)=>{ const el=$(id); if (!el) return; if (txt!=null) el.textContent=txt; if (attr&&val) el.setAttribute(attr,val); };
  set("headTel", C.telDisplay, "href", "tel:"+C.telHref);
  set("heroTel", C.telDisplay, "href", "tel:"+C.telHref);
  set("footTel", C.telDisplay, "href", "tel:"+C.telHref);
  set("footTel2", C.tel2Display, "href", "tel:"+C.tel2Href);
  set("footMail", C.email, "href", "mailto:"+C.email);
  set("footAddrTxt", C.address);
  set("footAddr", null, "href", "https://maps.app.goo.gl/kM1ZKyeTqTg2Hdr96");
  set("footHours", C.hours);
  set("footLegal", "© "+new Date().getFullYear()+" "+CONFIG.COMPANY_NAME+" · RCCM "+C.rccm+" · IFU "+C.ifu+" — Tous droits réservés.");
  set("footSite", null, "href", C.site);
  ["headWa","heroWa","footWa","bbWa"].forEach(id=>{
    const el=$(id); if (!el) return;
    el.href="https://wa.me/"+CONFIG.WHATSAPP_PHONE;
    el.target="_blank"; el.rel="noopener";
  });
}

function init(){
  state=defaultState();
  DEFAULT_COUNTRY=GEO.defaultCountry||"Bénin";
  fillCountrySelect($("fromCountry"));
  fillCountrySelect($("toCountry"));
  fillFloors($("fFloorFrom"));
  fillFloors($("fFloorTo"));
  const d=new Date(); d.setHours(0,0,0,0);
  $("eDate").min=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  try{
    const raw=localStorage.getItem(LS_KEY);
    if (raw){
      const s=JSON.parse(raw);
      if (s && s.A){ restoreData=normalize(s); $("restoreBanner").hidden=false;
        $("restoreTxt").textContent="Ticket "+((restoreData.T&&restoreData.T.ref)||"sans référence")+" — sauvegardé le "+((restoreData.T&&restoreData.T.savedAt)?fmtDT(restoreData.T.savedAt):"date inconnue")+". Vous pouvez la reprendre ou démarrer un nouveau devis.";
      }
    }
  }catch(e){}
  injectContact();
  bindEvents();
  renderAll();
  showStep("A");
}

/* Chargement de geo.json puis démarrage */
async function boot(){
  try{
    if (window.__GEO_DATA__){ GEO=window.__GEO_DATA__; }
    else {
      const res=await fetch("geo.json");
      if (!res.ok) throw new Error("geo.json indisponible (HTTP "+res.status+")");
      GEO=await res.json();
    }
    if (!GEO || !GEO.countries || !GEO.order) throw new Error("format geo.json invalide");
    init();
  }catch(e){
    const el=$("geoError");
    if (el){
      el.hidden=false;
      el.innerHTML="<b>Impossible de charger les données géographiques (geo.json).</b><br>"+
        "Si vous ouvrez le fichier directement (double-clic), votre navigateur bloque la lecture locale. "+
        "Lancez un petit serveur dans le dossier : <code>python -m http.server</code> puis ouvrez <code>http://localhost:8000</code>, "+
        "ou déployez les fichiers en ligne (Netlify, etc.).";
    }
  }
}
if (document.readyState==="loading") document.addEventListener("DOMContentLoaded", boot); else boot();
