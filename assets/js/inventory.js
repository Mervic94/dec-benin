/* ============================================================
   DEC — inventory.js v2 (devis.html uniquement, section B-2)

   Inventaire détaillé par pièces, inspiré des calculateurs
   professionnels : chaque objet a un volume type (m³),
   des boutons − / + règlent la quantité, le volume total
   se met à jour en direct et alimente le ticket (estimator.js)
   via l'événement « dec:inventory-change » { vol, count }.

   · Liaison automatique A/ → B-2 : à l'écoute de
     « dec:housing » (émis par estimator.js). Si l'inventaire
     est vide, l'inventaire type du logement choisi se charge
     tout seul ; sinon un bouton « Charger l'inventaire type »
     le propose sans écraser la saisie.
   · Persistance localStorage « dec-inventory » (quantités).
   · Bilingue FR/EN (re-render à « dec:lang »).
   ============================================================ */
(function(){
'use strict';
var TABS = document.getElementById('invTabs');
if(!TABS) return; /* pas sur cette page */

var D = window.DEC || {};
var STORE_KEY = 'dec-inventory';

function isEn(){ return (D.LANG && D.LANG()) === 'en'; }
function t(fr, en){ return isEn() ? en : fr; }
function fmt(n){ return (Math.round(n*10)/10).toLocaleString(isEn()?'en-US':'fr-FR'); }

/* ============ DONNÉES : pièces & objets (volumes types m³) ============ */
var CATS = [
  { id:'sejour', fr:'Salon & séjour', en:'Living room' },
  { id:'chambre', fr:'Chambres',     en:'Bedrooms' },
  { id:'cuisine', fr:'Cuisine & électroménager', en:'Kitchen & appliances' },
  { id:'sdb',    fr:'Salle de bain & buanderie', en:'Bathroom & laundry' },
  { id:'divers', fr:'Cartons & divers', en:'Boxes & misc.' }
];

var ITEMS = [
  /* --- Salon & séjour --- */
  { id:'can2',    cat:'sejour', fr:'Canapé 2 places',        en:'2-seat sofa',        vol:1.2 },
  { id:'can3',    cat:'sejour', fr:'Canapé 3 places',        en:'3-seat sofa',        vol:1.8 },
  { id:'canang',  cat:'sejour', fr:'Canapé d’angle',          en:'Corner sofa',        vol:2.8 },
  { id:'fauteuil',cat:'sejour', fr:'Fauteuil',               en:'Armchair',           vol:0.5 },
  { id:'tabbas',  cat:'sejour', fr:'Table basse',            en:'Coffee table',       vol:0.3 },
  { id:'meubtv',  cat:'sejour', fr:'Meuble TV',              en:'TV stand',           vol:0.6 },
  { id:'biblio',  cat:'sejour', fr:'Étagère / bibliothèque', en:'Shelf / bookcase',   vol:0.8 },
  { id:'vitrine', cat:'sejour', fr:'Meuble vitrine',         en:'Display cabinet',    vol:1.0 },
  { id:'tabmang', cat:'sejour', fr:'Table à manger',         en:'Dining table',       vol:1.3 },
  { id:'chaise',  cat:'sejour', fr:'Chaise',                 en:'Chair',              vol:0.15 },
  { id:'tapis',   cat:'sejour', fr:'Tapis',                  en:'Carpet',             vol:0.25 },
  { id:'tv',      cat:'sejour', fr:'Téléviseur',             en:'TV set',             vol:0.25 },
  /* --- Chambres --- */
  { id:'lit1',    cat:'chambre', fr:'Lit une place',         en:'Single bed',         vol:1.1 },
  { id:'lit2',    cat:'chambre', fr:'Lit double',            en:'Double bed',         vol:2.0 },
  { id:'litking', cat:'chambre', fr:'Lit king size',         en:'King-size bed',      vol:2.6 },
  { id:'arm2',    cat:'chambre', fr:'Armoire 2 portes',      en:'2-door wardrobe',    vol:2.4 },
  { id:'arm4',    cat:'chambre', fr:'Armoire 3–4 portes',    en:'3–4-door wardrobe',  vol:3.6 },
  { id:'commode', cat:'chambre', fr:'Commode',               en:'Dresser',            vol:0.9 },
  { id:'chevet',  cat:'chambre', fr:'Table de chevet',       en:'Nightstand',         vol:0.25 },
  { id:'bureau',  cat:'chambre', fr:'Bureau',                en:'Desk',               vol:0.8 },
  { id:'chbureau',cat:'chambre', fr:'Chaise de bureau',      en:'Office chair',       vol:0.3 },
  { id:'matelas', cat:'chambre', fr:'Matelas supplémentaire',en:'Extra mattress',     vol:0.6 },
  { id:'coiffeuse',cat:'chambre',fr:'Coiffeuse',             en:'Dressing table',     vol:0.6 },
  { id:'miroir',  cat:'chambre', fr:'Miroir / cadre',        en:'Mirror / frame',     vol:0.15 },
  /* --- Cuisine & électroménager --- */
  { id:'frigo',   cat:'cuisine', fr:'Réfrigérateur',         en:'Refrigerator',       vol:1.4 },
  { id:'congel',  cat:'cuisine', fr:'Congélateur',           en:'Freezer',            vol:1.0 },
  { id:'cuisin',  cat:'cuisine', fr:'Cuisinière / four',     en:'Stove / oven',       vol:0.8 },
  { id:'micro',   cat:'cuisine', fr:'Micro-ondes',           en:'Microwave',          vol:0.25 },
  { id:'plach',   cat:'cuisine', fr:'Placard haut',          en:'Wall cupboard',      vol:0.7 },
  { id:'placb',   cat:'cuisine', fr:'Placard bas / îlot',    en:'Base cupboard',      vol:0.9 },
  { id:'tabcuis', cat:'cuisine', fr:'Table de cuisine',      en:'Kitchen table',      vol:1.0 },
  { id:'hotte',   cat:'cuisine', fr:'Hotte / extracteur',    en:'Extractor hood',     vol:0.2 },
  { id:'ptelect', cat:'cuisine', fr:'Petit électroménager',  en:'Small appliance',    vol:0.15 },
  /* --- Salle de bain & buanderie --- */
  { id:'lavlinge',cat:'sdb', fr:'Machine à laver',           en:'Washing machine',    vol:1.0 },
  { id:'chauf',   cat:'sdb', fr:'Chauffe-eau / chaudière',   en:'Water heater',       vol:0.5 },
  { id:'vasque',  cat:'sdb', fr:'Meuble vasque',             en:'Vanity unit',        vol:0.4 },
  { id:'cartsdb', cat:'sdb', fr:'Carton salle de bain',      en:'Bathroom box',       vol:0.15 },
  /* --- Cartons & divers --- */
  { id:'cartstd', cat:'divers', fr:'Carton standard',        en:'Standard box',       vol:0.2 },
  { id:'cartliv', cat:'divers', fr:'Carton livres',          en:'Book box',           vol:0.15 },
  { id:'valise',  cat:'divers', fr:'Valise / sac de voyage', en:'Suitcase',           vol:0.2 },
  { id:'sac',     cat:'divers', fr:'Sac / bidon 50 L',       en:'Sack / 50 L jerrycan',vol:0.35 },
  { id:'velo',    cat:'divers', fr:'Vélo',                   en:'Bicycle',            vol:0.5 },
  { id:'moto',    cat:'divers', fr:'Moto',                   en:'Motorcycle',         vol:1.2 },
  { id:'plante',  cat:'divers', fr:'Plante en pot',          en:'Potted plant',       vol:0.3 },
  { id:'ventilo', cat:'divers', fr:'Ventilateur',            en:'Fan',                vol:0.2 },
  { id:'clim',    cat:'divers', fr:'Climatiseur split',      en:'Split A/C unit',     vol:0.35 },
  { id:'groupe',  cat:'divers', fr:'Groupe électrogène',     en:'Power generator',    vol:0.9 },
  { id:'cuve',    cat:'divers', fr:'Cuve / réservoir',       en:'Tank / reservoir',   vol:0.6 },
  { id:'tabouret',cat:'divers', fr:'Tabouret',               en:'Stool',              vol:0.12 },
  { id:'coude',   cat:'divers', fr:'Machine à coudre',       en:'Sewing machine',     vol:0.3 }
];

/* ============ INVENTAIRES TYPES PAR LOGEMENT (config.js ids) ============ */
var PRESETS = {
  etudiant: { lit1:1, bureau:1, chbureau:1, commode:1, cartstd:4, valise:1 },
  chambre:  { lit2:1, arm2:1, commode:1, chevet:1, tv:1, cartstd:4 },
  appart:   { can3:1, tabbas:1, meubtv:1, tabmang:1, chaise:4, tv:1, lit2:1, arm2:1, commode:1, chevet:1,
              frigo:1, cuisin:1, micro:1, plach:2, lavlinge:1, cartsdb:2, cartstd:8, valise:2 },
  villa:    { can3:1, canang:1, fauteuil:2, tabbas:1, meubtv:1, vitrine:1, tabmang:1, chaise:6, tapis:1, tv:1,
              lit2:2, litking:1, arm2:2, arm4:1, commode:2, chevet:2, bureau:1, chbureau:1,
              frigo:1, congel:1, cuisin:1, micro:1, plach:3, placb:2, tabcuis:1,
              lavlinge:1, chauf:1, cartsdb:3, cartstd:14, valise:4, sac:3, plante:2, ventilo:2, clim:2 },
  bureau:   { bureau:4, chbureau:4, arm2:2, tabmang:1, chaise:6, biblio:2, micro:1, frigo:1,
              cartstd:15, cartliv:4, clim:3, ventilo:3 },
  industriel:{ cartstd:20, sac:10, cuve:4, groupe:1, moto:1, tabouret:8, cartliv:6 }
};

/* ============ ÉTAT ============ */
var qty = {};       /* { itemId: n } */
var active = 'sejour';
var lastPreset = null; /* id du preset chargé en dernier */
var presetDirty = false; /* l'utilisateur a modifié à la main → ne plus écraser */

function load(){
  try{
    var raw = localStorage.getItem(STORE_KEY);
    if(raw){
      var data = JSON.parse(raw);
      if(data && data.qty) qty = data.qty;
      if(data && data.lastPreset) lastPreset = data.lastPreset;
      presetDirty = !!(data && data.dirty);
    }
  }catch(e){}
}
function save(){
  try{ localStorage.setItem(STORE_KEY, JSON.stringify({ qty:qty, lastPreset:lastPreset, dirty:presetDirty })); }catch(e){}
}
function item(id){ for(var i=0;i<ITEMS.length;i++){ if(ITEMS[i].id===id) return ITEMS[i]; } return null; }
function countOf(id){ return qty[id]||0; }
function hasItems(){ return Object.keys(qty).some(function(k){ return qty[k] > 0; }); }

function totals(){
  var vol = 0, n = 0;
  Object.keys(qty).forEach(function(k){
    var it = item(k);
    if(it && qty[k] > 0){ vol += it.vol * qty[k]; n += qty[k]; }
  });
  return { vol:Math.round(vol*10)/10, count:n };
}

/* ============ RENDU ============ */
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'); }

function renderTabs(){
  TABS.innerHTML = CATS.map(function(c){
    var sub = catVol(c.id);
    return '<button type="button" class="inv-tab'+(c.id===active?' on':'')+'" data-cat="'+c.id+'">'
      + esc(t(c.fr,c.en)) + (sub > 0 ? ' <small>'+fmt(sub)+' m³</small>' : '')
      + '</button>';
  }).join('');
}
function catVol(catId){
  var v = 0;
  ITEMS.forEach(function(it){ if(it.cat === catId && qty[it.id] > 0) v += it.vol * qty[it.id]; });
  return Math.round(v*10)/10;
}
function renderPanels(){
  var P = document.getElementById('invPanels');
  if(!P) return;
  P.innerHTML = CATS.map(function(c){
    if(c.id !== active) return '';
    return '<div class="inv-panel on" role="group" aria-label="'+esc(t(c.fr,c.en))+'">'
      + '<div class="inv-grid">' + ITEMS.filter(function(i){ return i.cat === c.id; }).map(function(it){
          var n = countOf(it.id);
          return '<div class="inv-item'+(n>0?' has':'')+'" data-id="'+it.id+'">'
            + '<div class="inv-info"><b>'+esc(t(it.fr,it.en))+'</b>'
            + '<span class="inv-vol">'+String(it.vol).replace('.',',')+' m³</span></div>'
            + '<div class="inv-step">'
            + '<button type="button" class="step-btn" data-act="minus" data-id="'+it.id+'" aria-label="'+(isEn()?'Remove one':'Retirer un·une')+' '+esc(t(it.fr,it.en))+'">−</button>'
            + '<output class="step-n" aria-live="polite">'+n+'</output>'
            + '<button type="button" class="step-btn" data-act="plus" data-id="'+it.id+'" aria-label="'+(isEn()?'Add one':'Ajouter un·une')+' '+esc(t(it.fr,it.en))+'">+</button>'
            + '</div></div>';
        }).join('') + '</div></div>';
  }).join('');
}
function renderFoot(){
  var tt = totals();
  var el = document.getElementById('invTotal');
  if(el){
    el.innerHTML = tt.count === 0
      ? '<span class="inv-zero">'+t('Inventaire vide — ajoutez vos objets pour affiner le volume.','Empty inventory — add your items to refine the volume.')+'</span>'
      : '<b>'+fmt(tt.vol)+' m³</b><span>'+tt.count+' '+t('objet(s) inventorié(s)','inventoried item(s)')+'</span>';
  }
  var pb = document.getElementById('invPresetBtn');
  if(pb && lastPreset){
    var h = (window.DEC_CONFIG || {}).pricing || {};
    var hs = (h.housing||[]).filter(function(x){ return x.id === lastPreset; })[0];
    if(hs) pb.textContent = t('Charger l’inventaire type « ','Load the standard “ ') + t(hs.label, hs.labelEn||hs.label) + ' »';
  }
}
function render(){ renderTabs(); renderPanels(); renderFoot(); }

/* ============ PUBLIE AU TICKET ============ */
/* Détail par article (avec quantités), dans l'ordre des pièces :
   alimente le récapitulatif (ticket, e-mail, espace client). */
function detail(){
  var out = [];
  CATS.forEach(function(c){
    ITEMS.forEach(function(it){
      var n = countOf(it.id);
      if(it.cat === c.id && n > 0){
        out.push({ id:it.id, fr:it.fr, en:it.en, vol:it.vol, qty:n });
      }
    });
  });
  return out;
}
function publish(){
  var tt = totals();
  document.dispatchEvent(new CustomEvent('dec:inventory-change', { detail:{
    vol:tt.vol, count:tt.count, hasItems:hasItems(), items:detail()
  } }));
}

/* ============ ACTIONS ============ */
function bump(id, d){
  var it = item(id); if(!it) return;
  var n = Math.max(0, Math.min(99, countOf(id) + d));
  if(n === 0) delete qty[id]; else qty[id] = n;
  presetDirty = true;
  save(); renderTabs(); renderPanels(); renderFoot(); publish();
}
function loadPreset(pid){
  var pr = PRESETS[pid]; if(!pr) return;
  qty = {};
  Object.keys(pr).forEach(function(k){ qty[k] = pr[k]; });
  lastPreset = pid;
  presetDirty = false;
  save(); render(); publish();
}

TABS.addEventListener('click', function(e){
  var b = e.target.closest('.inv-tab');
  if(!b) return;
  active = b.dataset.cat;
  renderTabs(); renderPanels();
});
document.getElementById('invPanels').addEventListener('click', function(e){
  var b = e.target.closest('.step-btn');
  if(!b) return;
  bump(b.dataset.id, b.dataset.act === 'plus' ? 1 : -1);
});
var rst = document.getElementById('invReset');
if(rst) rst.addEventListener('click', function(){
  qty = {}; lastPreset = null; presetDirty = false; save(); render(); publish();
});
var pb = document.getElementById('invPresetBtn');
if(pb) pb.addEventListener('click', function(){
  var hid = (document.querySelector('input[name=housing]:checked')||{}).value;
  loadPreset(hid && PRESETS[hid] ? hid : 'appart');
});

/* ============ LIAISON A/ → B-2 ============ */
document.addEventListener('dec:housing', function(e){
  var id = (e.detail||{}).id;
  if(!id || !PRESETS[id]) return;
  /* Auto-charge tant que la saisie manuelle est « propre » :
     inventaire vide, ou inventaire = inventaire type non modifié. */
  if(!hasItems() || (!presetDirty && lastPreset && lastPreset !== id)){
    loadPreset(id); return;
  }
  if(lastPreset === id && !presetDirty) return; /* déjà aligné */
  var b = document.getElementById('invPresetBtn');
  if(b){
    b.classList.add('suggest');
    var h = (window.DEC_CONFIG || {}).pricing || {};
    var hs = (h.housing||[]).filter(function(x){ return x.id === id; })[0];
    if(hs) b.textContent = t('Charger l’inventaire type « ','Load the standard “ ') + t(hs.label, hs.labelEn||hs.label) + ' »';
  }
});

/* ============ i18n ============ */
if(D.onLangChange) D.onLangChange(function(){ render(); });

/* ============ BOOT ============ */
load();
render();
publish();

/* API minimale (tests) */
window.DEC_INV = {
  totals: totals,
  hasItems: hasItems,
  loadPreset: loadPreset,
  detail: detail,
  qty: function(){ return qty; }
};
})();
