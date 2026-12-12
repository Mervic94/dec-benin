/* ============================================================
   DEC — realisations.js v1.2
   Page « Nos Réalisations & Avis Clients »
   Lit assets/js/realisations-data.js (window.DEC_REALISATIONS)
   et construit : bandeau draft, chiffres, galerie filtrable,
   visionneuse plein écran (lightbox), avis style WhatsApp.

   ── v1.2 : AVIS RÉELS + ÉTOILES + API ──────────────────────
   1. Avis réels de réserve (6 avis DEC 2017–2025) + rendu
      étoiles 1–5 OPTIONNEL : on n'affiche des étoiles que si
      l'avis en a une (jamais inventée).
   2. Badge : compteur seul, ou moyenne fournie par l'API
      (dès 10 avis notés — calculée côté serveur).
   3. Lien « Voir tous les avis clients » vers avis.html.
   4. Avis en direct : GET api/avis?limit=6 remplace la réserve
      statique quand le backend répond ; sinon réserve affichée.

   ── v1.1 : CORRECTION « LES VIDÉOS NE JOUENT PAS » ──────────
   1. Le lecteur lightbox passe maintenant muted + playsinline :
      les navigateurs (Chrome, Safari, Edge) REFUSENT de lancer
      automatiquement une vidéo avec le son activé — c'est la
      politique d'autoplay. Le son se réactive d'un clic sur
      l'icône volume des contrôles du lecteur.
   2. Fichier absent ou format non lisible (ex. .mov iPhone,
      .webm sur Safari) : un cartel explicite affiche le chemin
      attendu et le format à utiliser, au lieu d'un écran noir.
   3. Si le poster d'une tuile vidéo ne charge pas, un aperçu
      muet de la vidéo elle-même le remplace dans la grille.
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
    /* v1.1 : si le poster d'une vidéo ne charge pas (fichier
       absent, remplacé, mauvais nom), on le remplace par un
       aperçu muet de la vidéo elle-même — ou on masque l'image
       cassée si aucune vidéo n'est renseignée. */
    const tileImg = btn.querySelector('img');
    tileImg.addEventListener('error', function(){
      if(it.type==='video' && it.src){
        const pv = document.createElement('video');
        pv.muted = true; pv.setAttribute('muted','');
        pv.setAttribute('playsinline','');
        pv.preload = 'metadata';
        pv.src = it.src;
        pv.style.cssText = 'display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:#1c1412';
        tileImg.replaceWith(pv);
      } else {
        tileImg.style.visibility = 'hidden';
      }
    });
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
   v1.1 : lecteur vidéo muted + playsinline (sinon les
   navigateurs bloquent le démarrage automatique), cartel
   d'erreur explicite si le fichier est absent ou illisible.
   ============================================================ */
let lb = null, lbStage = null, lbCap = null, cur = 0, visible = [];

function lbVisibleList(){
  const list = [];
  document.querySelectorAll('.rvw-tile').forEach(function(t){
    if(t.style.display !== 'none') list.push(items[+t.dataset.i]);
  });
  return list;
}
/* Cartel d'information réutilisé : vidéo à ajouter OU fichier
   introuvable / format non lisible.
   Langue choisie AU MOMENT DU RENDU (langNow) : main.js ne
   collecte les nœuds [data-en] qu'une fois au chargement, un
   cartel créé dynamiquement ne serait donc jamais traduit. */
function lbTodo(html){
  lbStage.appendChild(el('div','rvw-lb-todo', html));
}
function renderLb(){
  const it = visible[cur];
  const cap = L(it);
  const EN = langNow() === 'en';
  lbStage.innerHTML = '';
  if(it.type==='video' && it.src){
    const v = document.createElement('video');
    /* Politique d'autoplay des navigateurs : une vidéo ne peut
       démarrer seule que si elle est MUETTE et (sur iPhone)
       playinline. Le son se réactive via l'icône volume. */
    v.controls = true;
    v.muted = true; v.setAttribute('muted','');
    v.autoplay = true; v.setAttribute('autoplay','');
    v.setAttribute('playsinline','');
    v.setAttribute('preload','auto');
    v.src = it.src;
    if(it.poster) v.poster = it.poster;
    v.addEventListener('error', function(){
      lbStage.innerHTML = '';
      lbTodo(EN
        ? '<b>Video missing or unreadable format</b>'+
          '<span>The page tries to play <code>'+it.src+'</code>. Check: '+
          '(1) the file exists at this path in <code>assets/images/realisations/</code>; '+
          '(2) the format is <b>MP4 (H.264 + AAC)</b> — a phone .mov or .webm does not play everywhere; '+
          '(3) the file stays under 30 MB.</span>'
        : '<b>Vidéo introuvable ou format non lisible</b>'+
          '<span>La page essaie de lire <code>'+it.src+'</code>. Vérifiez : '+
          '(1) le fichier existe bien à ce chemin dans <code>assets/images/realisations/</code> ; '+
          '(2) le format est <b>MP4 (H.264 + AAC)</b> — un .mov de téléphone ou un .webm ne se lit pas partout ; '+
          '(3) la taille reste raisonnable (moins de 30 Mo).</span>');
      lbCap.innerHTML = '<span>'+cap+'</span><small>'+(cur+1)+' / '+visible.length+'</small>';
    });
    lbStage.appendChild(v);
    /* Certains navigateurs n'honorent pas l'attribut autoplay
       seul : on demande explicitement la lecture. */
    const p = v.play(); if(p && p.catch) p.catch(function(){ /* l'utilisateur lancera via les contrôles */ });
  } else if(it.type==='video'){
    lbStage.appendChild(el('img','', ''));
    lbStage.lastChild.src = it.poster || '';
    lbTodo(EN
      ? '<b>Video to be added</b>'+
        '<span>Drop the .mp4 file into <code>assets/images/realisations/</code> '+
        'then set its path in <code>src</code>, in <code>assets/js/realisations-data.js</code>.</span>'
      : '<b>Vidéo à ajouter</b>'+
        '<span>Déposez le fichier .mp4 dans <code>assets/images/realisations/</code> '+
        'puis renseignez son chemin dans <code>src</code>, dans <code>assets/js/realisations-data.js</code>.</span>');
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
   v1.2 : avis RÉELS (les 6 avis fournis par DEC = réserve
   statique), étoiles optionnelles (1–5, jamais inventées),
   badge sans moyenne tant que l'API n'en fournit pas, lien
   vers avis.html, et récupération automatique des nouveaux
   avis publiés par l'API (GET api/avis) avec repli statique
   si le backend n'est pas disponible. Le site ne casse jamais.
   ============================================================ */
const STAR = function(n, big){
  return '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:'+(big?'15px':'13px')+';height:'+(big?'15px':'13px')+';vertical-align:-2px"><path fill="#F2C14E" d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2-6.2 3.2 1.2-6.8-5-4.9 6.9-1z"/></svg>';
};
function avisStars(note){
  note = Number(note)||0;
  if(note < 1 || note > 5) return '';
  let h = '<span aria-label="'+note+'/5" style="white-space:nowrap">';
  for(let i=0;i<note;i++) h += STAR(true);
  h += '</span>';
  return h;
}
/* Rendu d'une carte avis — accepte le format données statiques
   { name, place, date, note?, fr } ET le format API
   { nom, place, date_label, note, texte }. */
function avisCard(a, i){
  const name  = a.name || a.nom || '';
  const place = a.place || '';
  const date  = a.date || a.date_label || '';
  const text  = L(a.fr !== undefined ? a : { fr: a.texte || a.fr || '' });
  const initials = name.split(/[\s&-]+/).filter(Boolean).slice(0,2).map(function(w){ return w[0]; }).join('').toUpperCase();
  const card = el('article','rvw-avis rv');
  card.style.setProperty('--d', (i%3)*0.07+'s');
  card.innerHTML =
    '<div class="rvw-avis-head">'+
      '<span class="rvw-avatar" aria-hidden="true">'+initials+'</span>'+
      '<div><b>'+name+'</b><span>'+(place||'&nbsp;')+'</span></div>'+
      (DRAFT ? '<span class="rvw-ex" data-en="Example">Exemple</span>' : '')+
    '</div>'+
    '<div class="rvw-bubble">'+
      (avisStars(a.note) ? '<div style="margin-bottom:6px">'+avisStars(a.note)+'</div>' : '')+
      '<p>'+text+'</p>'+
      '<span class="rvw-meta">'+date+' '+CHECKS2+'</span>'+
    '</div>'+
    (a.svc ? '<div class="rvw-svc">'+ICO.truck+'<span data-en="'+a.svc.en+'">'+a.svc.fr+'</span></div>' : '');
  return card;
}
const avisHost = document.getElementById('rvwAvis');
if(avisHost && D.avis){
  const badgeHost = document.getElementById('rvwAvisBadge');
  function renderBadge(b){
    if(!badgeHost) return;
    /* Moyenne affichée SEULEMENT si l'API en fournit une
       (calculée côté serveur dès 10 avis notés). Sinon :
       compteur seul — on n'invente jamais une note. */
    badgeHost.innerHTML =
      '<span class="rvw-badge">'+(b.note ? ICO.star+'<b>'+b.note+'</b>' : '')+
      '<span data-en="client reviews on WhatsApp">avis clients WhatsApp</span>'+
      '<em>'+(b.count || D.avis.length)+'</em></span>'+
      (DRAFT ? '<span class="rvw-badge rvw-badge-draft" data-en="Examples to be replaced">exemples à remplacer</span>' : '');
  }
  renderBadge(D.avisBadge || {});

  const wrap = el('div','rvw-avis-grid');
  function renderCards(list){
    wrap.innerHTML = '';
    (list||[]).forEach(function(a, i){ wrap.appendChild(avisCard(a, i)); });
  }
  renderCards(D.avis);
  avisHost.appendChild(wrap);

  /* Lien vers la page dédiée (tous les avis, jusqu'à 1000). */
  const all = el('p','rv');
  all.style.cssText = 'text-align:center;margin-top:20px';
  all.innerHTML = '<a href="avis.html" style="font-family:var(--mono);font-size:13px;letter-spacing:.06em;font-weight:700;text-decoration:none;border-bottom:2px solid var(--gold);padding-bottom:2px" data-en="See all client reviews">Voir tous les avis clients '+
    '<svg class="ico" style="width:13px;height:13px"><use href="#ic-arr"/></svg></a>';
  avisHost.appendChild(all);

  if(D.avisNote){
    const note = el('p','rvw-note rv');
    const waTxt = 'Bonjour DEC,\nVoici mon retour après mon déménagement : ';
    const WA = (window.DEC_CONFIG && window.DEC_CONFIG.contact && window.DEC_CONFIG.contact.whatsapp) || '2290166355509';
    note.innerHTML =
      '<span data-en="'+D.avisNote.en+'">'+D.avisNote.fr+'</span> '+
      '<a href="https://wa.me/'+WA+'?text='+encodeURIComponent(waTxt)+'" target="_blank" rel="noopener">WhatsApp '+ICO.wa+'</a>';
    avisHost.appendChild(note);
  }

  /* --- Avis en direct (backend Vercel) ---
     GET api/avis?limit=6 : remplace la réserve statique par les
     vrais avis publiés (les 6 plus récents, note moyenne incluse
     dès 10 avis notés). Échec ou backend absent → la réserve
     statique reste affichée, rien ne casse. */
  (function(){
    try{
      if(!window.fetch) return;
      const ctrl = ('AbortController' in window) ? new AbortController() : null;
      const to = ctrl ? setTimeout(function(){ ctrl.abort(); }, 4000) : null;
      fetch('api/avis?limit=6', ctrl ? { signal: ctrl.signal } : undefined)
        .then(function(r){ if(to) clearTimeout(to); return r.ok ? r.json() : null; })
        .then(function(j){
          if(!j || !j.success || !Array.isArray(j.items) || !j.items.length) return;
          renderCards(j.items);
          renderBadge({
            count: j.total || j.items.length,
            note : j.noteMoyenne || ''
          });
        })
        .catch(function(){ /* silencieux : réserve statique conservée */ });
    }catch(e){ /* silencieux */ }
  })();
}
})();
