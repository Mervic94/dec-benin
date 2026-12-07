/* ============================================================
   DEC — dec-map.js v1 (devis.html uniquement)

   Carte « B/ Le trajet » : Leaflet + OpenStreetMap.
   · Géocodage automatique du lieu sélectionné (Nominatim,
     requêtes espacées + requêtes obsolètes annulées).
   · Marqueurs D (départ) et A (arrivée) DRAGGABLES —
     réajustables manuellement au besoin ; au drag, un
     géocodage inverse met à jour l'adresse affichée.
   · Distance routière réelle (OSRM public) sinon à vol
     d'oiseau ×1,3 ; publiée à estimator.js via l'événement
     « dec:route-km » { km, src }.
   · Entrée : événement « dec:route-change »
     { From:{c,v,a,q,r}, To:{c,v,a,q,r} } émis par estimator.js.
   · Repli total si Leaflet ou l'API géomaps est injoignable :
     le message .map-fallback reste affiché et la distance
     indicative (config.js) continue d'alimenter le ticket.
   ============================================================ */
(function(){
'use strict';
var MAP_EL = document.getElementById('decMap');
if(!MAP_EL) return; /* pas sur cette page */

var D = window.DEC || {};
function isEn(){ return (D.LANG && D.LANG()) === 'en'; }

/* ---------- état ---------- */
var map = null, line = null, ready = false;
var pts = { From:null, To:null };   /* {lat,lng,label} */
var reqSeq = { From:0, To:0 };
var revSeq = { From:0, To:0 };
var timer = { From:null, To:null };
var lastFetch = 0;

function $(id){ return document.getElementById(id); }

/* ---------- icônes des repères ---------- */
function pin(cls, letter, lab){
  return L.divIcon({
    className:'',
    html:'<span class="dec-pin '+cls+'"><b>'+letter+'</b><i>'+lab+'</i></span>',
    iconSize:[34,34], iconAnchor:[17,17], popupAnchor:[0,-20]
  });
}
function pinFrom(){ return pin('pin-from','D', isEn()?'Start':'Départ'); }
function pinTo(){ return pin('pin-to','A', isEn()?'Drop-off':'Arrivée'); }

/* ---------- init carte ---------- */
function init(){
  if(ready || typeof L === 'undefined') return;
  ready = true;
  var fb = MAP_EL.parentNode.querySelector('.map-fallback');
  if(fb) fb.hidden = true;
  map = L.map(MAP_EL, { scrollWheelZoom:false, zoomControl:true, attributionControl:true });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom:18, minZoom:3,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(map);
  map.setView([8.6, 2.5], 7); /* Bénin */

  ['From','To'].forEach(function(side){
    pts[side] = null;
  });
  onResizeKeep();
  fit();
}
function onResizeKeep(){
  var t;
  window.addEventListener('resize', function(){ clearTimeout(t); t = setTimeout(function(){ if(map) map.invalidateSize(); }, 180); });
}

/* ---------- requêtes distantes, espacées ≥ 1,1 s ---------- */
function throttle(){
  var now = Date.now(), wait = Math.max(0, 1100 - (now - lastFetch));
  lastFetch = now + wait;
  return new Promise(function(res){ setTimeout(res, wait); });
}

/* ---------- géocodage (aller) ---------- */
function qOf(s){
  var parts = [s.q, s.a, s.v, s.c].filter(function(x){ return x && x !== '—'; });
  parts = parts.filter(function(x,i){ return parts.indexOf(x) === i; });
  if(!parts.length) return '';
  var c = s.c || 'Bénin';
  if(parts.indexOf(c) === -1) parts.push(c);
  return parts.join(', ');
}
function geocode(side, s){
  init();
  if(!ready || !map) return;
  var seq = ++reqSeq[side];
  /* cascade de précision : complet → sans quartier → sans arrondissement */
  var qs = [qOf(s)];
  var less = { c:s.c, v:s.v, a:s.a, q:'' };  qs.push(qOf(less));
  var less2 = { c:s.c, v:s.v, a:'', q:'' };  qs.push(qOf(less2));
  qs = qs.filter(Boolean).filter(function(x,i){ return qs.indexOf(x) === i; });
  if(!qs.length) return;
  var tryIdx = 0;
  function attempt(){
    if(seq !== reqSeq[side]) return;
    throttle().then(function(){
      if(seq !== reqSeq[side]) return;
      var url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=fr&q=' + encodeURIComponent(qs[tryIdx]);
      return fetch(url).then(function(r){ return r.ok ? r.json() : []; });
    }).then(function(res){
      if(seq !== reqSeq[side]) return;
      if(res && res[0] && typeof res[0].lat === 'string'){
        setPoint(side, parseFloat(res[0].lat), parseFloat(res[0].lon), qs[tryIdx], false);
        noteFound(side);
      }else if(tryIdx < qs.length - 1){
        tryIdx++;
        attempt();
      }else{
        noteNotFound(side);
      }
    }).catch(function(){ /* réseau indisponible : silencieux */ });
  }
  attempt();
}
function noteNotFound(side){
  var el = $('mapDist');
  if(!el) return;
  el.textContent = side === 'From'
    ? (isEn() ? 'Start not found — drag the pin to place it.'
              : 'Départ introuvable — faites glisser le repère pour le placer.')
    : (isEn() ? 'Drop-off not found — drag the pin to place it.'
              : 'Arrivée introuvable — faites glisser le repère pour la placer.');
}
function noteFound(side){ /* rien : la distance s'affiche via route() */ }

/* ---------- géocodage inverse (après drag) ---------- */
function reverse(side, lat, lng){
  var seq = ++revSeq[side];
  throttle().then(function(){
    if(seq !== revSeq[side]) return;
    var url = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=fr&lat='+lat+'&lon='+lng;
    return fetch(url).then(function(r){ return r.ok ? r.json() : null; });
  }).then(function(res){
    if(seq !== revSeq[side] || !res) return;
    var bits = (res.display_name||'').split(',').slice(0,3).map(function(s){ return s.trim(); });
    if(pts[side]){ pts[side].label = bits.join(', ') || pts[side].label; }
    route();
  }).catch(function(){});
}

/* ---------- pose / déplacement des repères ---------- */
var markers = { From:null, To:null };
function setPoint(side, lat, lng, label, fromUser){
  pts[side] = { lat:lat, lng:lng, label:label||'' };
  if(markers[side]){
    markers[side].setLatLng([lat,lng]);
    if(side === 'From') markers[side].setIcon(pinFrom()); else markers[side].setIcon(pinTo());
  }else{
    var m = L.marker([lat,lng], {
      draggable:true,
      icon: side === 'From' ? pinFrom() : pinTo(),
      keyboard:true, autoPan:true
    }).addTo(map);
    m.on('dragstart', function(){ if(map) map.closePopup(); });
    m.on('dragend', function(){
      var p = m.getLatLng();
      reverse(side, p.lat, p.lng);
    });
    markers[side] = m;
  }
  route();
  fit();
  if(fromUser) return;
}

/* ---------- distance & publication ---------- */
function havKm(a, b){
  var R = 6371, rad = Math.PI/180;
  var dLa = (b.lat-a.lat)*rad, dLo = (b.lng-a.lng)*rad;
  var x = Math.sin(dLa/2)*Math.sin(dLa/2) + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLo/2)*Math.sin(dLo/2);
  return 2*R*Math.atan2(Math.sqrt(x), Math.sqrt(1-x));
}
function route(){
  var A = pts.From, B = pts.To;
  var el = $('mapDist');
  if(!A && !B){ if(el) el.textContent = '—'; return; }
  if(!A || !B){
    if(el) el.textContent = isEn()
      ? 'Set both places to measure the route.'
      : 'Renseignez départ et arrivée pour mesurer le trajet.';
    if(line){ map.removeLayer(line); line = null; }
    return;
  }
  drawLine(A, B);
  var seq = ++route._seq || (route._seq = 1);
  var key = route._key = A.lat+','+A.lng+'|'+B.lat+','+B.lng;
  var seqOwn = ++route._oseq || (route._oseq = 1);
  throttle().then(function(){
    if(route._oseq !== seqOwn) return null;
    var url = 'https://router.project-osrm.org/route/v1/driving/'
      + A.lng+','+A.lat+';'+B.lng+','+B.lat+'?overview=false&alternatives=false';
    return fetch(url).then(function(r){ return r.ok ? r.json() : null; });
  }).then(function(js){
    if(route._oseq !== seqOwn) return;
    var km = null, src = null;
    if(js && js.routes && js.routes[0] && js.routes[0].distance){
      km = Math.round(js.routes[0].distance/100)/10; /* m → km, 1 décimale */
      src = 'road';
    }else{
      km = Math.round(havKm(A,B) * 1.3 * 10)/10;
      src = 'bird';
    }
    publish(km, src);
  }).catch(function(){
    if(route._oseq !== seqOwn) return;
    publish(Math.round(havKm(A,B) * 1.3 * 10)/10, 'bird');
  });
}
function publish(km, src){
  var el = $('mapDist');
  var road = src === 'road';
  var kmTxt = (Math.round(km*10)/10).toLocaleString(isEn() ? 'en-US' : 'fr-FR');
  if(el){
    el.textContent = (isEn() ? 'Measured distance: ' : 'Distance mesurée : ') + '≈ ' + kmTxt
      + ' km ' + (road ? (isEn()?'(road)':'(route)') : (isEn()?'(straight line ×1.3)':'(à vol d’oiseau ×1,3)'));
  }
  document.dispatchEvent(new CustomEvent('dec:route-km', { detail:{ km:km, src:src } }));
}
function drawLine(A, B){
  if(line){ map.removeLayer(line); line = null; }
  line = L.polyline([[A.lat,A.lng],[B.lat,B.lng]], {
    color:'#E9A70C', weight:2.5, opacity:.85, dashArray:'7 9'
  }).addTo(map);
}

/* ---------- cadrage ---------- */
function fit(){
  if(!ready || !map) return;
  var A = pts.From, B = pts.To;
  if(A && B){
    map.fitBounds([[A.lat,A.lng],[B.lat,B.lng]], { padding:[46,46], maxZoom:14 });
  }else if(A || B){
    var p = A || B;
    map.setView([p.lat,p.lng], 13);
  }
}

/* ---------- entrée : changements de la cascade ---------- */
document.addEventListener('dec:route-change', function(e){
  var d = e.detail || {};
  init();
  if(!ready) return;
  ['From','To'].forEach(function(side){
    var s = d[side];
    if(!s) return;
    clearTimeout(timer[side]);
    timer[side] = setTimeout(function(){ geocode(side, s); }, side === 'From' ? 0 : 350);
  });
});

/* ---------- helpers UI ---------- */
document.addEventListener('DOMContentLoaded', function(){
  var fitBtn = $('mapFit');
  if(fitBtn) fitBtn.addEventListener('click', function(){ init(); fit(); });
});
/* init immédiat si le DOM est déjà prêt */
if(document.readyState !== 'loading') init();

/* ---------- i18n : rafraîchir les libellés des repères ---------- */
if(D.onLangChange) D.onLangChange(function(){
  if(!ready) return;
  if(markers.From) markers.From.setIcon(pinFrom());
  if(markers.To)   markers.To.setIcon(pinTo());
});

/* API minimale exposée (tests Playwright) */
window.DEC_MAP = {
  ready: function(){ return ready; },
  points: function(){ return { From:pts.From, To:pts.To }; },
  fit: fit
};
})();
