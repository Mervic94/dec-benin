/* ============================================================
   DEC — avis.js v1.0
   Page « Tous les avis clients » (avis.html)
   - Sans backend : affiche la réserve statique (realisations-data.js)
     + un message d'information. Aucune pagination.
   - Avec backend : GET api/avis?page=N&limit=20 → les vrais avis
     publiés, paginés (jusqu'à 1000 en registre ; le plus ancien
     est archivé automatiquement en CSV au-delà — côté API).
   - Étoiles 1–5 affichées SEULEMENT sur les avis qui en ont une
     (jamais inventées). Moyenne affichée dès que l'API en fournit
     une (calculée côté serveur à partir de 10 avis notés).
   - Citations en français même en mode EN (les mots d'un client
     ne se traduisent pas sans son accord).
   Aucune dépendance (main.js assure l'i18n des éléments statiques
   et le footer ; store.js garantit la présence de dec-lang).
   ============================================================ */
(function(){
'use strict';
const D = window.DEC_REALISATIONS;
if(!D) return;
const langNow = function(){ return (localStorage.getItem('dec-lang')==='en') ? 'en' : 'fr'; };
const L = function(o){ return o ? (o[langNow()] || o.fr || '') : ''; };
const PAGE_SIZE = 20;
const AVIS_MAX  = 1000; /* cohérent avec la rotation côté API */

/* ---------- helpers ---------- */
function el(tag, cls, html){
  const n = document.createElement(tag);
  if(cls) n.className = cls;
  if(html !== undefined) n.innerHTML = html;
  return n;
}
const ICO = {
  star:'<svg class="ico" style="width:15px;height:15px" aria-hidden="true"><use href="#ic-star"/></svg>',
  wa:'<svg class="ico" style="width:17px;height:17px" aria-hidden="true"><use href="#ic-wa"/></svg>'
};
const CHECKS2 = '<svg width="16" height="11" viewBox="0 0 18 11" aria-hidden="true" style="vertical-align:-1px"><path d="M1 6.2 4.4 9.6 11 2" fill="none" stroke="#53BDEB" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.6 6.2 10 9.6 16.6 2" fill="none" stroke="#53BDEB" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function starsHtml(note){
  note = Number(note)||0;
  if(note < 1 || note > 5) return '';
  let h = '<span aria-label="'+note+'/5" style="white-space:nowrap">';
  for(let i=0;i<note;i++) h += ICO.star;
  h += '</span>';
  return h;
}
/* Carte avis — formats statiques { name, place, date, note?, fr }
   et API { nom, place, date_label, note, texte } acceptés. */
function avisCard(a, i){
  const name  = a.name || a.nom || '';
  const place = a.place || '';
  const date  = a.date || a.date_label || '';
  const text  = (a.fr !== undefined) ? L(a) : (a.texte || '');
  const initials = name.split(/[\s&-]+/).filter(Boolean).slice(0,2).map(function(w){ return w[0]; }).join('').toUpperCase();
  const card = el('article','rvw-avis rv');
  card.style.setProperty('--d', (i%3)*0.07+'s');
  card.innerHTML =
    '<div class="rvw-avis-head">'+
      '<span class="rvw-avatar" aria-hidden="true">'+initials+'</span>'+
      '<div><b>'+name+'</b><span>'+(place||'&nbsp;')+'</span></div>'+
    '</div>'+
    '<div class="rvw-bubble">'+
      (starsHtml(a.note) ? '<div style="margin-bottom:6px">'+starsHtml(a.note)+'</div>' : '')+
      '<p>'+text+'</p>'+
      '<span class="rvw-meta">'+date+' '+CHECKS2+'</span>'+
    '</div>';
  return card;
}

/* ---------- éléments ---------- */
const listHost  = document.getElementById('avisList');
const badgeHost = document.getElementById('avisBadge');
const pagerHost = document.getElementById('avisPager');
let page = 1;

function renderBadge(b){
  if(!badgeHost) return;
  badgeHost.innerHTML =
    '<span class="rvw-badge">'+(b.note ? ICO.star+'<b>'+b.note+'</b>' : '')+
    '<span data-en="client reviews on WhatsApp">avis clients WhatsApp</span>'+
    '<em>'+(b.count || 0)+'</em></span>';
}
function renderNote(){
  const t = langNow() === 'en';
  const WA = (window.DEC_CONFIG && window.DEC_CONFIG.contact && window.DEC_CONFIG.contact.whatsapp) || '2290166355509';
  const waTxt = t
    ? 'Hello DEC, here is my feedback after my move: '
    : 'Bonjour DEC,\nVoici mon retour après mon déménagement : ';
  const note = el('p','rvw-note rv');
  note.innerHTML = (t
    ? 'Every review is published with the client\'s consent: first name and initial only, never a phone number. After your own move, your client space invites you to leave yours — or share it directly on WhatsApp.'
    : 'Chaque avis est publié avec l\'accord du client : prénom et initiale uniquement, jamais de numéro de téléphone. Après votre propre déménagement, votre espace client vous propose de laisser le vôtre — ou partagez-le directement sur WhatsApp.')+
    ' <a href="https://wa.me/'+WA+'?text='+encodeURIComponent(waTxt)+'" target="_blank" rel="noopener">WhatsApp '+ICO.wa+'</a>';
  listHost.appendChild(note);
}
function renderPager(t, p, pages){
  if(!pagerHost) return;
  pagerHost.innerHTML = '';
  if(pages <= 1) return;
  const prev = el('button','btn btn-inv',
    (t?'‹ Previous':'‹ Précédent'));
  prev.type = 'button';
  prev.disabled = p <= 1;
  prev.addEventListener('click', function(){ go(p-1); });
  const next = el('button','btn btn-inv',
    (t?'Next ›':'Suivant ›'));
  next.type = 'button';
  next.disabled = p >= pages;
  next.addEventListener('click', function(){ go(p+1); });
  const lbl = el('span','',
    '<span style="font-family:var(--mono);font-size:12.5px;letter-spacing:.06em">'+(t?'Page':'Page')+' '+p+' / '+pages+'</span>');
  pagerHost.appendChild(prev);
  pagerHost.appendChild(lbl);
  pagerHost.appendChild(next);
}
function renderStatic(){
  const t = langNow() === 'en';
  renderBadge(D.avisBadge || { count: (D.avis||[]).length });
  listHost.innerHTML = '';
  const wrap = el('div','rvw-avis-grid');
  (D.avis||[]).forEach(function(a, i){ wrap.appendChild(avisCard(a, i)); });
  listHost.appendChild(wrap);
  renderNote();
  renderPager(t, 1, 1);
}
function renderApi(j){
  const t = langNow() === 'en';
  renderBadge({ count: j.total, note: j.noteMoyenne || '' });
  listHost.innerHTML = '';
  const wrap = el('div','rvw-avis-grid');
  (j.items||[]).forEach(function(a, i){ wrap.appendChild(avisCard(a, i)); });
  listHost.appendChild(wrap);
  renderNote();
  const pages = Math.max(1, Math.ceil((j.total||0) / PAGE_SIZE));
  renderPager(t, j.page || page, Math.min(pages, Math.ceil(AVIS_MAX / PAGE_SIZE)));
}
function go(p){
  page = p;
  listHost.style.opacity = '.45';
  fetchApi();
}
function fetchApi(){
  const ctrl = ('AbortController' in window) ? new AbortController() : null;
  const to = ctrl ? setTimeout(function(){ ctrl.abort(); }, 6000) : null;
  fetch('api/avis?page='+page+'&limit='+PAGE_SIZE, ctrl ? { signal: ctrl.signal } : undefined)
    .then(function(r){ if(to) clearTimeout(to); return r.ok ? r.json() : null; })
    .then(function(j){
      listHost.style.opacity = '';
      if(!j || !j.success || !Array.isArray(j.items) || !j.items.length){ renderStatic(); return; }
      renderApi(j);
    })
    .catch(function(){
      if(to) clearTimeout(to);
      listHost.style.opacity = '';
      renderStatic();
    });
}

/* ---------- lancement ---------- */
if(listHost){
  listHost.style.opacity = '.45';
  fetchApi(); /* repli statique automatique si l'API ne répond pas */
}
/* Re-rendu au changement de langue (les citations restent en
   français : seuls les libellés de la page se traduisent). */
if(window.DEC && DEC.onLangChange){
  DEC.onLangChange(function(){ page = 1; fetchApi(); });
}
})();
