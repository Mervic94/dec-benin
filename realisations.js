/* ============================================================
   DEC — realisations.js v1.0
   Page « Nos Réalisations & Avis Clients »
   Lit assets/js/realisations-data.js (window.DEC_REALISATIONS)
   et construit : bandeau draft, chiffres, galerie filtrable,
   visionneuse plein écran (lightbox) et avis style WhatsApp.
   Aucune dépendance : les chiffres animés (.cnt) et l'i18n
   ([data-en]) sont gérés par main.js chargé après.
   ============================================================ */
(function(){
'use strict';
const D = window.DEC_REALISATIONS;
if(!D) return;
const DRAFT = !!D.DRAFT_MODE;
const langNow = function(){ return (localStorage.getItem('dec-lang')==='en') ? 'en' : 'fr'; };
const L = function(o){ return o ? (o[langNow()] || o.fr || '') : ''; };

/* ---------- helpers ---------- */
function el(tag, cls, html){
  const n = document.createElement(tag);
  if(cls) n.className = cls;
  if(html !== undefined) n.innerHTML = html;
  return n;
}
const ICO = {
  wa:'<svg class="ico" style="width:17px;height:17px" aria-hidden="true"><use href="#ic-wa"/></svg>',
  star:'<svg class="ico" style="width:16px;height:16px" aria-hidden="true"><use href="#ic-star"/></svg>',
  check:'<svg class="ico" style="width:16px;height:16px" aria-hidden="true"><use href="#ic-check"/></svg>',
  truck:'<svg class="ico" style="width:14px;height:14px" aria-hidden="true"><use href="#ic-truck"/></svg>'
};
const CHECKS2 = '<svg width="16" height="11" viewBox="0 0 18 11" aria-hidden="true" style="vertical-align:-1px"><path d="M1 6.2 4.4 9.6 11 2" fill="none" stroke="#53BDEB" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.6 6.2 10 9.6 16.6 2" fill="none" stroke="#53BDEB" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* ============================================================
   BANDEAU DRAFT (affiché tant que DRAFT_MODE = true)
   ============================================================ */
if(DRAFT){
  const host = document.getElementById('rvwDraftHost');
  if(host){
    host.innerHTML =
      '<div class="rvw-draft" role="note">'+
        '<b>⚠️ Page en préparation</b>'+
        '<p>Les photos, vidéos, chiffres et avis affichés ci-dessous sont des <b>exemples de présentation</b>. '+
        'Remplacez-les par les vraies données de DEC dans le fichier <code>assets/js/realisations-data.js</code> '+
        '(puis passez <code>DRAFT_MODE</code> à <code>false</code>) avant toute communication officielle.</p>'+
      '</div>';
  }
}

/* ============================================================
   CHIFFRES CLÉS (bandeau sombre, compteurs animés par main.js)
   ============================================================ */
const statsHost = document.getElementById('rvwStats');
if(statsHost && D.stats){
  let h = '';
  D.stats.forEach(function(s, i){
    h += '<div class="stat rv"'+(i?' style="--d:'+(i*0.08)+'s"':'')+'>'+
         '<b><span class="cnt" data-count="'+s.n+'">0</span><em>'+s.suffix+'</em></b>'+
         '<span data-en="'+s.en+'">'+s.fr+'</span></div>';
  });
  statsHost.innerHTML = '<div class="wrap"><div class="stats-grid">'+h+'</div></div>';
}

/* ============================================================
   GALERIE — filtres + tuiles photo/vidéo
   ============================================================ */
const galHost = document.getElementById('rvwGallery');
const items = [];
if(galHost){
  (D.gallery||[]).forEach(function(g, i){ items.push(Object.assign({type:'photo', idx:i}, g)); });
  (D.videos||[]).forEach(function(v, i){ items.push(Object.assign({type:'video', idx:i}, v)); });

  /* barre de filtres */
  const bar = el('div','rvw-filters');
  (D.filters||[]).forEach(function(f, i){
    const b = el('button','rvw-fchip'+(i===0?' on':''),
      '<span data-en="'+f.en+'">'+f.fr+'</span>');
    b.type = 'button';
    b.dataset.cat = f.id;
    b.setAttribute('aria-pressed', i===0 ? 'true' : 'false');
    b.addEventListener('click', function(){
      bar.querySelectorAll('.rvw-fchip').forEach(function(x){
        x.classList.toggle('on', x===b);
        x.setAttribute('aria-pressed', x===b ? 'true':'false');
      });
      applyFilter(f.id);
    });
    bar.appendChild(b);
  });
  galHost.appendChild(bar);

  /* grille */
  const grid = el('div','rvw-grid');
  items.forEach(function(it, i){
    const cap = L(it);
    const fig = el('figure','rvw-tile rv'+(it.type==='video'?' is-video':''));
    fig.dataset.cat = it.cat;
    fig.dataset.i = i;
    fig.style.setProperty('--d', (i%4)*0.06+'s');
    const btn = el('button','rvw-btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', (it.type==='video'?'Lire la vidéo : ':'Agrandir : ')+cap);
    let inner = '<img src="'+(it.type==='video' ? (it.poster || it.src) : it.src)+'" alt="'+cap+'" loading="lazy">';
    if(it.type==='video'){
      inner += '<span class="rvw-play" aria-hidden="true"><svg viewBox="0 0 24 24" style="width:22px;height:22px"><path fill="currentColor" d="M8 5.5v13l11-6.5z"/></svg></span>'+
               '<span class="rvw-vbadge" data-en="Video">Vidéo</span>';
    }
    inner += '<figcaption><span>'+cap+'</span><em>'+(it.type==='video'?'▶':'')+'</em></figcaption>';
    btn.innerHTML = inner;
    btn.addEventListener('click', function(){ openLb(i); });
    fig.appendChild(btn);
    grid.appendChild(fig);
  });
  galHost.appendChild(grid);

  /* note sous la galerie */
  const note = el('p','photos-note rv');
  note.innerHTML = ICO.check + '<span data-en="'+
    (DRAFT ? 'Placeholder visuals pending real DEC photos and videos. Click a photo to enlarge.'
           : 'Click a photo or video to view full screen. Captions show the type of service.')+'">'+
    (DRAFT ? 'Visuels provisoires en attente des vraies photos et vidéos DEC. Cliquez sur une photo pour l\u2019agrandir.'
           : 'Cliquez sur une photo ou une vidéo pour l\u2019afficher en plein écran. Les légendes indiquent le type de prestation.')+
    '</span>';
  galHost.appendChild(note);

  function applyFilter(cat){
    grid.querySelectorAll('.rvw-tile').forEach(function(t){
      t.style.display = (cat==='all' || t.dataset.cat===cat) ? '' : 'none';
    });
  }
}

/* ============================================================
   LIGHTBOX (plein écran, clavier : Échap / ← / →)
   ============================================================ */
let lb = null, lbStage = null, lbCap = null, cur = 0, visible = [];

function lbVisibleList(){
  const list = [];
  document.querySelectorAll('.rvw-tile').forEach(function(t){
    if(t.style.display !== 'none') list.push(items[+t.dataset.i]);
  });
  return list;
}
function renderLb(){
  const it = visible[cur];
  const cap = L(it);
  lbStage.innerHTML = '';
  if(it.type==='video' && it.src){
    const v = el('video');
    v.controls = true; v.autoplay = true; v.src = it.src;
    if(it.poster) v.poster = it.poster;
    v.setAttribute('playsinline','');
    lbStage.appendChild(v);
  } else if(it.type==='video'){
    lbStage.appendChild(el('img','', ''));
    lbStage.lastChild.src = it.poster || '';
    lbStage.appendChild(el('div','rvw-lb-todo',
      '<b data-en="Video to be added">Vidéo à ajouter</b><span data-en="Drop the .mp4 file into assets/images/realisations/ and set its path in assets/js/realisations-data.js.">Déposez le fichier .mp4 dans <code>assets/images/realisations/</code> puis renseignez son chemin dans <code>assets/js/realisations-data.js</code>.</span>'));
  } else {
    const im = el('img');
    im.src = it.src; im.alt = cap;
    lbStage.appendChild(im);
  }
  lbCap.innerHTML = '<span>'+cap+'</span><small>'+(cur+1)+' / '+visible.length+'</small>';
}
function openLb(i){
  visible = lbVisibleList();
  const pos = visible.indexOf(items[i]);
  cur = pos >= 0 ? pos : 0;
  if(!lb){
    lb = el('div','rvw-lb');
    lb.setAttribute('role','dialog'); lb.setAttribute('aria-modal','true');
    lb.innerHTML =
      '<button class="rvw-lb-x" type="button" aria-label="Fermer">✕</button>'+
      '<button class="rvw-lb-p" type="button" aria-label="Précédent">‹</button>'+
      '<button class="rvw-lb-n" type="button" aria-label="Suivant">›</button>'+
      '<div class="rvw-lb-stage"></div>'+
      '<div class="rvw-lb-cap"></div>';
    document.body.appendChild(lb);
    lbStage = lb.querySelector('.rvw-lb-stage');
    lbCap = lb.querySelector('.rvw-lb-cap');
    lb.querySelector('.rvw-lb-x').addEventListener('click', closeLb);
    lb.querySelector('.rvw-lb-p').addEventListener('click', function(){ cur=(cur-1+visible.length)%visible.length; renderLb(); });
    lb.querySelector('.rvw-lb-n').addEventListener('click', function(){ cur=(cur+1)%visible.length; renderLb(); });
    lb.addEventListener('click', function(e){ if(e.target===lb) closeLb(); });
    document.addEventListener('keydown', function(e){
      if(!lb.classList.contains('open')) return;
      if(e.key==='Escape') closeLb();
      if(e.key==='ArrowLeft'){ cur=(cur-1+visible.length)%visible.length; renderLb(); }
      if(e.key==='ArrowRight'){ cur=(cur+1)%visible.length; renderLb(); }
    });
  }
  renderLb();
  lb.classList.add('open');
  document.body.style.overflow = 'hidden';
  lb.querySelector('.rvw-lb-x').focus();
}
function closeLb(){
  if(!lb) return;
  lb.classList.remove('open');
  lbStage.innerHTML = '';
  document.body.style.overflow = '';
}

/* ============================================================
   AVIS CLIENTS — bulles style WhatsApp
   ============================================================ */
const avisHost = document.getElementById('rvwAvis');
if(avisHost && D.avis){
  const badgeHost = document.getElementById('rvwAvisBadge');
  if(badgeHost && D.avisBadge){
    badgeHost.innerHTML =
      '<span class="rvw-badge">'+ICO.star+'<b>'+D.avisBadge.note+'</b>'+
      '<span data-en="client reviews on WhatsApp">avis clients WhatsApp</span>'+
      '<em>'+D.avisBadge.count+'</em></span>'+
      (DRAFT ? '<span class="rvw-badge rvw-badge-draft" data-en="Examples to be replaced">exemples à remplacer</span>' : '');
  }

  const wrap = el('div','rvw-avis-grid');
  D.avis.forEach(function(a, i){
    const initials = a.name.split(/[\s&-]+/).filter(Boolean).slice(0,2).map(function(w){ return w[0]; }).join('').toUpperCase();
    const card = el('article','rvw-avis rv');
    card.style.setProperty('--d', (i%3)*0.07+'s');
    card.innerHTML =
      '<div class="rvw-avis-head">'+
        '<span class="rvw-avatar" aria-hidden="true">'+initials+'</span>'+
        '<div><b>'+a.name+'</b><span>'+a.place+'</span></div>'+
        (DRAFT ? '<span class="rvw-ex" data-en="Example">Exemple</span>' : '')+
      '</div>'+
      '<div class="rvw-bubble">'+
        '<p>'+L(a)+'</p>'+
        '<span class="rvw-meta">'+a.date+' '+CHECKS2+'</span>'+
      '</div>'+
      '<div class="rvw-svc">'+ICO.truck+'<span data-en="'+a.svc.en+'">'+a.svc.fr+'</span></div>';
    wrap.appendChild(card);
  });
  avisHost.appendChild(wrap);

  if(D.avisNote){
    const note = el('p','rvw-note rv');
    const waTxt = 'Bonjour DEC,\nVoici mon retour après mon déménagement : ';
    const WA = (window.DEC_CONFIG && window.DEC_CONFIG.contact && window.DEC_CONFIG.contact.whatsapp) || '2290166355509';
    note.innerHTML =
      '<span data-en="'+D.avisNote.en+'">'+D.avisNote.fr+'</span> '+
      '<a href="https://wa.me/'+WA+'?text='+encodeURIComponent(waTxt)+'" target="_blank" rel="noopener">WhatsApp '+ICO.wa+'</a>';
    avisHost.appendChild(note);
  }
}
})();
