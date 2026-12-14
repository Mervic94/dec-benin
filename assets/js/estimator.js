/* ============================================================
   DEC — estimator.js v7 (parcours « Accueil → Devis → Espace client »)

   DEUX MODES, selon la page :
   · LITE — index.html (#devis) : le formulaire ne demande QUE
     le départ et l'arrivée. Le CTA principal envoie le visiteur
     COMPLÉTER SON ESTIMATION SUR LA PAGE DEVIS (inventaire
     détaillé, options, délais) : sessionStorage « dec-route »
     transporte les valeurs brutes + la référence DEC-…, et
     « dec-draft » reste écrit pour l'espace client (suivi).
   · COMPLET — devis.html : A/ logement · B/ trajet (+ carte
     via dec-map.js) · B-2 inventaire détaillé (inventory.js) ·
     C/ options · D/ délais.
     - Si « dec-route » existe : B/ est PRÉREMPLIE automatiquement,
       la référence du ticket est reprise à l'identique, un
       bandeau de confirmation s'affiche et la carte géocode.
     - Le volume du ticket vient de l'inventaire (B-2) ;
       la distance vient de la carte (prioritaire), sinon de
       la table indicative (config.js).

   Événements publiés : dec:route-change, dec:housing.
   Événements écoutés : dec:route-km (carte), dec:inventory-change.
   ============================================================ */
(function(){
'use strict';
function boot(){
  const D   = window.DEC;
  const CFG = window.DEC_CONFIG || {};
  const P   = (D && D.pricing) || CFG.pricing || {};
  const form = document.getElementById('quoteForm');
  if(!form) return;

  const errs = CFG.validatePricing ? CFG.validatePricing(P) : [];
  if(errs.length) console.warn('[DEC estimator] Config à corriger :', errs);

  const $ = function(id){ return document.getElementById(id); };
  const isEn = function(){ return (D && D.LANG && D.LANG()) === 'en'; };
  const loc  = function(){ return isEn() ? 'en-US' : 'fr-FR'; };
  const esc  = function(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'); };
  const cmp  = function(a,b){ return a.localeCompare(b,'fr'); };

  /* ============ DRAFT ENTRANT (index → devis) ============ */
  let routeDraft = null;
  try{
    const raw = sessionStorage.getItem('dec-route');
    if(raw){
      const d = JSON.parse(raw);
      if(d && d.ref && d.From && d.To) routeDraft = d;
    }
  }catch(e){}
  const REF = (routeDraft && routeDraft.ref) || ((D && D.generateRef) ? D.generateRef() : 'DEC-' + Date.now());
  const lblRef = $('lblRef'), refEcho = $('refEcho');
  if(lblRef) lblRef.textContent = REF;
  if(refEcho) refEcho.textContent = REF;

  (function(){ const bc = $('barcode'); if(!bc) return;
    let h=''; for(let i=0;i<44;i++){ const w=[1.5,1.5,2.5,4][Math.floor(Math.random()*4)];
      h += '<i style="width:'+w+'px;margin-right:'+(1+Math.random()*2.2)+'px"></i>'; } bc.innerHTML=h; })();

  /* ============ DONNÉES DE LOCALISATION ============ */
  const BENIN = window.DEC_BENIN_LOCS || {};
  const GEO   = window.DEC_GEO   || { order:[], countries:{} };
  const COUNTRIES = ['Bénin'].concat((GEO.order||[]).filter(function(c){ return c !== 'Bénin'; }));

  /* Distances indicatives (config.js) : commune/ville → km depuis Cotonou */
  const KM = {};
  (P.benin||[]).forEach(function(dep){ (dep.communes||[]).forEach(function(c){
    if(typeof c.km === 'number') KM[c.name] = c.km; }); });
  (P.international||[]).forEach(function(c){
    if(typeof c.km === 'number') KM[c.name] = c.km; });

  /* ============ CASCADE D'UN CÔTÉ (départ ou arrivée) ============ */
  const sides = {};
  function wireSide(prefix){
    const cSel = $('q'+prefix+'C'), vSel = $('q'+prefix),
          aSel = $('q'+prefix+'Arr'), qSel = $('q'+prefix+'Q'),
          rInp = $('q'+prefix+'Ref');
    if(!cSel || !vSel || !aSel || !qSel) return;
    const side = { c:cSel, v:vSel, a:aSel, q:qSel, r:rInp };
    sides[prefix] = side;

    cSel.innerHTML = COUNTRIES.map(function(c){
      return '<option'+(c==='Bénin'?' selected':'')+'>'+esc(c)+'</option>';
    }).join('');

    const helpL2 = function(){ return isEn() ? (side.isBenin ? 'Arrondissement (optional)' : 'Commune (optional)') : (side.isBenin ? 'Arrondissement (optionnel)' : 'Commune (optionnelle)'); };
    const helpQ  = function(){ return isEn() ? 'Quarter (optional)' : 'Quartier (optionnel)'; };
    const helpPick = function(what){ return isEn() ? '— select '+what+' first —' : '— choisissez d\'abord '+what+' —'; };

    function country(){ return cSel.value || 'Bénin'; }

    function fillCommunes(){
      side.isBenin = country() === 'Bénin';
      if(side.isBenin){
        const byDep = {};
        Object.keys(BENIN).forEach(function(name){
          const dep = (BENIN[name] && BENIN[name].d) || '—';
          (byDep[dep] = byDep[dep] || []).push(name);
        });
        vSel.innerHTML = Object.keys(byDep).sort(cmp).map(function(dep){
          return '<optgroup label="'+esc(dep)+'">' +
            byDep[dep].sort(cmp).map(function(n){ return '<option>'+esc(n)+'</option>'; }).join('') +
            '</optgroup>';
        }).join('');
      }else{
        const co = GEO.countries[country()] || { cities: [] };
        vSel.innerHTML = (co.cities||[]).map(function(city){
          return '<option>'+esc(city.name)+'</option>';
        }).join('') || '<option>—</option>';
      }
      fillL2();
    }
    function fillL2(){
      qSel.innerHTML = '';
      qSel.disabled = true; qSel.style.opacity = .5;
      if(side.isBenin){
        const com = BENIN[vSel.value];
        const arrs = com && com.a ? Object.keys(com.a).sort(cmp) : [];
        if(!arrs.length){
          aSel.innerHTML = '<option value="">'+(isEn()?'No arrondissement listed':'Aucun arrondissement répertorié')+'</option>';
          aSel.disabled = true; aSel.style.opacity = .5;
          return;
        }
        aSel.disabled = false; aSel.style.opacity = 1;
        aSel.innerHTML = '<option value="">'+helpL2()+'</option>' +
          arrs.map(function(a){ return '<option>'+esc(a)+'</option>'; }).join('');
      }else{
        const co = GEO.countries[country()] || {};
        const city = (co.cities||[]).filter(function(x){ return x.name === vSel.value; })[0] || {};
        const coms = city.communes || [];
        if(!coms.length){
          aSel.innerHTML = '<option value="">'+(isEn()?'No commune listed':'Aucune commune répertoriée')+'</option>';
          aSel.disabled = true; aSel.style.opacity = .5;
          return;
        }
        aSel.disabled = false; aSel.style.opacity = 1;
        aSel.innerHTML = '<option value="">'+helpL2()+'</option>' +
          coms.map(function(m){ return '<option>'+esc(m.name)+'</option>'; }).join('');
      }
      fillQ();
    }
    function fillQ(){
      let qs = [];
      if(side.isBenin){
        const com = BENIN[vSel.value];
        if(com && com.a && aSel.value) qs = com.a[aSel.value] || [];
      }else{
        const co = GEO.countries[country()] || {};
        const city = (co.cities||[]).filter(function(x){ return x.name === vSel.value; })[0] || {};
        const com = (city.communes||[]).filter(function(x){ return x.name === aSel.value; })[0] || {};
        qs = com.quartiers || [];
      }
      if(!qs.length){
        const need = side.isBenin
          ? (isEn() ? 'an arrondissement' : 'un arrondissement')
          : (isEn() ? 'a commune' : 'une commune');
        qSel.innerHTML = '<option value="">'+(aSel.value ? helpQ() : helpPick(need))+'</option>';
        qSel.disabled = true; qSel.style.opacity = .5;
        return;
      }
      qSel.disabled = false; qSel.style.opacity = 1;
      qSel.innerHTML = '<option value="">'+helpQ()+'</option>' +
        qs.slice().sort(cmp).map(function(q){ return '<option>'+esc(q)+'</option>'; }).join('');
    }

    /* Point d'entrée unique des listeners de cascade : en LITE
       l'étiquette est pilotée par updateLite, sinon par updateQuote. */
    function refresh(){ if(LITE) updateLite(); else updateQuote(); }
    cSel.addEventListener('change', function(){ fillCommunes(); refresh(); });
    vSel.addEventListener('change', function(){ fillL2(); refresh(); });
    aSel.addEventListener('change', function(){ fillQ(); refresh(); });
    qSel.addEventListener('change', refresh);
    if(rInp) rInp.addEventListener('change', refresh);

    fillCommunes();
    return side;
  }

  /* Préremplissage depuis le draft brut (index → devis).
     Ordre strict : pays → communes → ville → arrondissements
     → arrondissement → quartiers → quartier → repère. */
  function applyRaw(prefix, raw){
    const s = sides[prefix]; if(!s || !raw) return;
    const has = function(sel, val){ return Array.prototype.some.call(sel.options, function(o){ return o.text === val; }); };
    if(raw.c && has(s.c, raw.c)) s.c.value = raw.c;
    s.isBenin = (s.c.value === 'Bénin');
    /* re-remplir les niveaux suivants sans passer par refresh */
    (function fillCommunesSilent(){
      if(s.isBenin){
        const byDep = {};
        Object.keys(BENIN).forEach(function(name){
          const dep = (BENIN[name] && BENIN[name].d) || '—';
          (byDep[dep] = byDep[dep] || []).push(name);
        });
        s.v.innerHTML = Object.keys(byDep).sort(cmp).map(function(dep){
          return '<optgroup label="'+esc(dep)+'">' +
            byDep[dep].sort(cmp).map(function(n){ return '<option>'+esc(n)+'</option>'; }).join('') +
            '</optgroup>';
        }).join('');
      }else{
        const co = GEO.countries[s.c.value] || { cities: [] };
        s.v.innerHTML = (co.cities||[]).map(function(city){
          return '<option>'+esc(city.name)+'</option>';
        }).join('') || '<option>—</option>';
      }
    })();
    if(raw.v && has(s.v, raw.v)) s.v.value = raw.v;
    (function fillL2Silent(){
      s.a.innerHTML = '';
      s.q.innerHTML = '';
      s.q.disabled = true; s.q.style.opacity = .5;
      if(s.isBenin){
        const com = BENIN[s.v.value];
        const arrs = com && com.a ? Object.keys(com.a).sort(cmp) : [];
        if(arrs.length){
          s.a.disabled = false; s.a.style.opacity = 1;
          s.a.innerHTML = '<option value=""></option>' +
            arrs.map(function(a){ return '<option>'+esc(a)+'</option>'; }).join('');
        }else{
          s.a.disabled = true; s.a.style.opacity = .5;
          s.a.innerHTML = '<option></option>';
        }
      }else{
        const co = GEO.countries[s.c.value] || {};
        const city = (co.cities||[]).filter(function(x){ return x.name === s.v.value; })[0] || {};
        const coms = city.communes || [];
        if(coms.length){
          s.a.disabled = false; s.a.style.opacity = 1;
          s.a.innerHTML = '<option value=""></option>' +
            coms.map(function(m){ return '<option>'+esc(m.name)+'</option>'; }).join('');
        }else{
          s.a.disabled = true; s.a.style.opacity = .5;
          s.a.innerHTML = '<option></option>';
        }
      }
    })();
    if(raw.a && has(s.a, raw.a)) s.a.value = raw.a;
    (function fillQSilent(){
      let qs = [];
      if(s.isBenin){
        const com = BENIN[s.v.value];
        if(com && com.a && s.a.value) qs = com.a[s.a.value] || [];
      }else{
        const co = GEO.countries[s.c.value] || {};
        const city = (co.cities||[]).filter(function(x){ return x.name === s.v.value; })[0] || {};
        const com = (city.communes||[]).filter(function(x){ return x.name === s.a.value; })[0] || {};
        qs = com.quartiers || [];
      }
      if(qs.length){
        s.q.disabled = false; s.q.style.opacity = 1;
        s.q.innerHTML = '<option value=""></option>' +
          qs.slice().sort(cmp).map(function(q){ return '<option>'+esc(q)+'</option>'; }).join('');
      }else{
        s.q.disabled = true; s.q.style.opacity = .5;
        s.q.innerHTML = '<option></option>';
      }
    })();
    if(raw.q && has(s.q, raw.q)) s.q.value = raw.q;
    if(s.r && raw.r) s.r.value = raw.r;
  }

  function preset(prefix, commune, city){
    const s = sides[prefix]; if(!s) return;
    if(s.c.value === 'Bénin'){
      if(commune && s.v.querySelector('option') &&
         Array.prototype.some.call(s.v.options, function(o){ return o.text === commune; })){ s.v.value = commune; }
    }else if(city){
      s.v.value = city;
    }
    /* déclenche le recalcul des niveaux inférieurs */
    s.v.dispatchEvent(new Event('change'));
  }

  function sideText(prefix){
    const s = sides[prefix]; if(!s) return '—';
    /* Les placeholders (ex. « — choisissez d'abord un arrondissement — »,
       « Aucun… ») ne doivent jamais apparaître dans le trajet. */
    const clean = function(v){ return !!v && v.indexOf('—') !== 0 && v.indexOf('Aucun') !== 0 && v.indexOf('No ') !== 0; };
    const parts = [s.v.value];
    if(clean(s.a.value)) parts.push(s.a.value);
    if(clean(s.q.value)) parts.push(s.q.value);
    let t = parts.filter(Boolean).join(', ');
    const r = s.r && s.r.value.trim() ? s.r.value.trim() : '';
    if(r) t += ' (' + r + ')';
    if(s.c.value !== 'Bénin' && t) t += ' — ' + s.c.value;
    return t || '—';
  }
  function isIntl(){ return sides.From && sides.To && sides.From.c.value !== sides.To.c.value; }
  function routeKm(){
    if(!sides.From || !sides.To) return null;
    if(sides.From.c.value !== 'Bénin' || sides.To.c.value !== 'Bénin') return null;
    const kf = KM[sides.From.v.value], kt = KM[sides.To.v.value];
    if(typeof kf !== 'number' || typeof kt !== 'number') return null;
    return Math.abs(kf - kt);
  }
  /* Distance la plus fiable : carte (déc:route-km) sinon config */
  let mapKm = null, mapSrc = null;
  function bestKm(){ return (mapKm !== null && isFinite(mapKm)) ? Math.round(mapKm*10)/10 : routeKm(); }
  function kmSource(){ return (mapKm !== null && isFinite(mapKm)) ? mapSrc : 'table'; }
  function fmtKm(km){ return (Math.round(km*10)/10).toLocaleString(loc()); }
  function distLabel(){
    const km = bestKm();
    if(km === null) return isEn() ? 'To be confirmed by DEC' : 'À confirmer par DEC';
    return '≈ ' + fmtKm(km) + ' km';
  }
  function tripTypeLabel(){
    if(!sides.From || !sides.To) return '—';
    if(isIntl()) return isEn() ? 'International move' : 'Déménagement international';
    if(sides.From.v.value === sides.To.v.value) return isEn() ? 'Local move (same city)' : 'Déménagement local / intra-urbain';
    return isEn() ? 'Inter-city move' : 'Déménagement interurbain';
  }
  function fmtDate(days){
    const d = new Date(); d.setDate(d.getDate()+days);
    return new Intl.DateTimeFormat(loc(),{weekday:'short',day:'numeric',month:'long'}).format(d).toUpperCase();
  }

  /* Brouillons sortants :
     · « dec-draft »  — texte résumé, consommé par l'espace client.
     · « dec-route »  — valeurs brutes + référence, consommé par
       devis.html pour préremplir B/ et reprendre le ticket. */
  function sideRaw(prefix){
    const s = sides[prefix]; if(!s) return null;
    return { c:s.c.value, v:s.v.value, a:s.a.value, q:s.q.value, r:(s.r && s.r.value ? s.r.value : '') };
  }
  function draftOf(){
    const d = { ref: REF, from: sideText('From'), to: sideText('To'),
                km: routeKm(), intl: isIntl() };
    if(LITE) return d;
    const s = readState();
    const hc = s.h ? housingById(s.h.value) : null;
    d.housingId  = s.h ? s.h.value : '';
    if(hc) d.housingLabel = isEn() ? (hc.labelEn||hc.label) : hc.label;
    if(s.h && s.h.dataset.vol) d.vol = s.h.dataset.vol;
    d.express = s.express;
    d.options = s.opts.slice();
    if(inv.hasItems){
      d.invVol    = (Math.round(inv.vol*10)/10).toLocaleString(loc()) + ' m³';
      d.invCount  = inv.count;
      d.inventory = (inv.items||[]).map(function(it){
        return { id:it.id, fr:it.fr, en:it.en, vol:it.vol, qty:it.qty };
      });
    }
    const n = $('fName'), p = $('fPhone'), dt = $('fDate'), nt = $('fNotes');
    if(n && n.value.trim())   d.name  = n.value.trim();
    if(p && p.value.trim())   d.phone = p.value.trim();
    if(dt && dt.value)        d.dateWanted = dt.value;
    if(nt && nt.value.trim()) d.notes = nt.value.trim();
    return d;
  }
  function routeOf(){
    return { ref: REF, ts: Date.now(),
             From: sideRaw('From'), To: sideRaw('To') };
  }
  function saveDraft(){
    try{ sessionStorage.setItem('dec-draft', JSON.stringify(draftOf())); }catch(e){}
    try{ sessionStorage.setItem('dec-route', JSON.stringify(routeOf())); }catch(e){}
  }

  /* ============================================================
     MODE LITE — index.html : Départ + Arrivée → page Devis
     ============================================================ */
  const LITE = !$('segHousing');
  const lblFrom = $('lblFrom'), lblTo = $('lblTo'), lblKm = $('lblKm'), tripTypeEl = $('tripType');
  const btnSpace = $('btnSpace'), btnLogin = $('btnLogin');
  function updateLite(){
    if(lblFrom) lblFrom.textContent = sideText('From');
    if(lblTo)   lblTo.textContent   = sideText('To');
    if(lblKm)   lblKm.textContent   = distLabel().toUpperCase();
    if(tripTypeEl) tripTypeEl.textContent = tripTypeLabel();
    const distVal = $('distVal'), distCost = $('distCost'), kmNow = bestKm();
    if(distVal) distVal.textContent = distLabel();
    if(distCost){
      distCost.textContent = (kmNow === null)
        ? (isEn()?'route to be confirmed by DEC':'route à confirmer par DEC')
        : (isEn()?'road distance (indicative)':'distance routière (indicative)');
      distCost.classList.toggle('hot', kmNow === null);
    }
    if(btnSpace){
      btnSpace.setAttribute('href', 'devis.html#estimateur');
      const t = btnSpace.querySelector('span[data-en]');
      if(t) t.innerHTML = isEn()
        ? 'Complete my estimate — detailed inventory, options, timing'
        : 'Compléter mon estimation — inventaire, options, délais';
    }
    if(btnLogin){
      btnLogin.setAttribute('href', 'connexion.html');
      const t = btnLogin.querySelector('span[data-en]');
      if(t) t.innerHTML = isEn()
        ? 'Track my request — sign in'
        : 'Suivre ma demande — se connecter';
    }
  }
  if(LITE){
    wireSide('From'); wireSide('To');
    preset('From','Cotonou'); preset('To','Abomey-Calavi');
    if(btnSpace) btnSpace.addEventListener('click', saveDraft);
    if(btnLogin) btnLogin.addEventListener('click', saveDraft);
    /* sauvegarde automatique : même une navigation directe vers
       devis.html conserve le trajet saisi */
    form.addEventListener('change', saveDraft);
    saveDraft();
    if(D && D.onLangChange) D.onLangChange(function(){ updateLite(); });
    /* le store charge sa base après ce script : rafraîchir le CTA
       quand il est prêt et à chaque connexion / déconnexion */
    if(window.DEC_STORE && window.DEC_STORE.on) window.DEC_STORE.on(function(){ updateLite(); });
    updateLite();
    return; /* LITE : rien d'autre à câbler sur l'index */
  }

  /* ============================================================
     MODE COMPLET — devis.html
     ============================================================ */
  const segHousing = $('segHousing'), optBoxes = $('optBoxes');
  const lblSvc = $('lblSvc'), lblVol = $('lblVol');
  const prioStamp = $('prioStamp'), btnWa = $('btnWa'), btnCopy = $('btnCopy');
  const money = function(n){ return n.toLocaleString(loc()); };

  /* état enrichi par les modules (carte / inventaire) */
  let inv = { vol:0, count:0, hasItems:false, items:[] };

  function emitRouteChange(){
    document.dispatchEvent(new CustomEvent('dec:route-change', { detail:{
      From: sideRaw('From'), To: sideRaw('To')
    }}));
  }
  function emitHousing(){
    const h = form.querySelector('input[name=housing]:checked');
    document.dispatchEvent(new CustomEvent('dec:housing', { detail:{ id: h ? h.value : null } }));
  }

  /* ---- Préremplissage depuis l'accueil + bandeau de reprise ---- */
  function applyDraftRoute(){
    if(!routeDraft) return;
    applyRaw('From', routeDraft.From);
    applyRaw('To', routeDraft.To);
    emitRouteChange();
    const ban = $('draftBanner');
    if(ban){
      ban.hidden = false;
      const dTxt = sideText('From') + '  →  ' + sideText('To');
      const dEl = ban.querySelector('.db-route');
      if(dEl) dEl.textContent = dTxt;
      const x = ban.querySelector('.db-close');
      if(x) x.addEventListener('click', function(){ ban.hidden = true; });
    }
  }

  function renderHousing(){
    if(!segHousing) return;
    const prev = form.querySelector('input[name=housing]:checked');
    const prevId = prev ? prev.value : (routeDraft && routeDraft.housing ? routeDraft.housing : P.housing[0].id);
    segHousing.innerHTML = P.housing.map(function(h,i){
      const lbl = isEn() ? (h.labelEn||h.label) : h.label;
      return '<label><input type="radio" name="housing" value="'+h.id+'" data-base="'+h.base+'" data-vol="'+esc(h.vol)+'"'
        + ((h.id===prevId||(!prev&&!i))?' checked':'')
        + '><span class="pill">'+esc(lbl)+'<small>'+esc(h.vol)+'</small></span></label>';
    }).join('');
  }
  function renderOpts(){
    if(!optBoxes) return;
    const prev = {};
    form.querySelectorAll('input[type=checkbox]:checked').forEach(function(c){ prev[c.dataset.id]=true; });
    optBoxes.innerHTML = P.options.map(function(o){
      const nm = isEn() ? (o.nameEn||o.name) : o.name;
      return '<label class="opt"><input type="checkbox" data-id="'+o.id+'" data-price="'+o.price+'"'
        + ' data-name="'+esc(o.name)+'" data-name-en="'+esc(o.nameEn||o.name)+'"'
        + (prev[o.id]?' checked':'')
        + '><span class="box" aria-hidden="true"></span><span><b>'+esc(nm)+'</b></span></label>';
    }).join('');
  }
  function readState(){
    const h = form.querySelector('input[name=housing]:checked');
    const express = !form.querySelector('input[name=speed]') ||
                    form.querySelector('input[name=speed]:checked').value === 'express';
    const km = bestKm(), intl = isIntl();
    let routeCost = 0;
    if(km !== null && km > P.kmIncluded){
      routeCost = Math.ceil((km - P.kmIncluded) * P.pricePerKm / P.roundTo) * P.roundTo;
    }
    const borderCost = intl ? (P.borderFee || 0) : 0;
    let optsCost = 0; const opts = [];
    form.querySelectorAll('input[type=checkbox]:checked').forEach(function(c){
      optsCost += +c.dataset.price;
      opts.push(isEn() ? (c.dataset.nameEn||c.dataset.name) : c.dataset.name);
    });
    let total = (+((h && h.dataset.base) || P.housing[0].base)) + routeCost + borderCost + optsCost;
    if(!express) total = total * (1 - (P.discountFlex || 0));
    total = Math.ceil(total / P.roundTo) * P.roundTo;
    return { h:h, express:express, km:km, intl:intl,
             routeCost:routeCost, borderCost:borderCost, opts:opts, total:total };
  }
  /* Volume affiché : inventaire détaillé (B-2) en priorité,
     sinon catégorie du logement (A/). */
  function volText(h){
    if(inv.hasItems && inv.vol > 0){
      return (Math.round(inv.vol*10)/10).toLocaleString(loc()) + ' m³';
    }
    return h ? h.dataset.vol : '';
  }
  function distTxt(){
    const km = bestKm(), src = kmSource();
    if(km === null) return isEn()?'to be confirmed by DEC':'à confirmer par DEC';
    if(src === 'road')   return '≈ '+fmtKm(km)+' km (carte, route)';
    if(src === 'bird')   return isEn() ? '≈ '+fmtKm(km)+' km (map)' : '≈ '+fmtKm(km)+' km (carte)';
    return '≈ '+fmtKm(km)+' km (indicative)';
  }
  function housingById(id){
    return (P.housing||[]).filter(function(h){ return h.id===id; })[0] || null;
  }
  function invLine(){
    if(!inv.hasItems || inv.count === 0) return null;
    return (Math.round(inv.vol*10)/10).toLocaleString(loc()) + ' m³ · ' + inv.count + (isEn()?' items':' objets');
  }
  function quickMsg(s){
    const optTxt = s.opts.length ? s.opts.join(', ') : (isEn()?'none':'aucune');
    const invT = invLine();
    return (isEn()
      ? "Hello DEC,\nI would like a quote for my move.\n\nReference: "+REF+"\nName: \nPhone: \nDate: \nSlot: \n"
        + "Pickup: "+sideText('From')+"\nDrop-off: "+sideText('To')+"\nDistance: "+distTxt()+"\n"
        + "Inventory: "+(invT||'—')+"\nService: "+(s.express?'Express 24/48h':'Flex \u2264 7 days')+"\n"
        + "Options: "+optTxt+"\nLift: \nNotes: \n\n"
        + "Estimated total volume: "+volText(s.h)+"\n\nPlease schedule the technical visit and send me my quote."
      : "Bonjour DEC,\nJe souhaite obtenir un devis pour mon déménagement.\n\nRéférence : "+REF+"\nNom : \nTéléphone : \nDate : \nCréneau : \n"
        + "Départ : "+sideText('From')+"\nArrivée : "+sideText('To')+"\nDistance : "+distTxt()+"\n"
        + "Inventaire : "+(invT||'—')+"\nService : "+(s.express?'Express — 24/48h':'Flex — dès 7 jours')+"\n"
        + "Options : "+optTxt+"\nAscenseur : \nPrécisions : \n\n"
        + "Volume total estimé : "+volText(s.h)+"\n\nMerci de programmer la visite technique et de m'envoyer mon devis.");
  }
  function openWa(msg){
    const url = (D && D.waLink) ? D.waLink(msg)
      : 'https://wa.me/'+((CFG.contact&&CFG.contact.whatsapp)||'2290166355509')+'?text='+encodeURIComponent(msg);
    const w = window.open(url,'_blank');
    if(!w) window.location.href = url;
  }
  function updateQuote(){
    /* En mode LITE (index), l'étiquette est gérée par updateLite —
       les listeners de la cascade appelle updateQuote par défaut,
       on sort donc immédiatement. */
    if(LITE) return;
    const s = readState();
    const S = D && D.S ? D.S() : null;
    const distVal = $('distVal'), distCost = $('distCost');
    if(distVal) distVal.textContent = distLabel();
    if(tripTypeEl) tripTypeEl.textContent = tripTypeLabel();
    if(distCost){
      distCost.textContent = (s.km === null)
        ? (isEn()?'route to be confirmed by DEC':'route à confirmer par DEC')
        : (isEn()?'road distance':'distance routière') + (kmSource()==='road' ? (isEn()?' (measured)':' (mesurée)') : (isEn()?' (indicative)':' (indicative)'));
      distCost.classList.toggle('hot', s.km === null);
    }
    if(lblFrom) lblFrom.textContent = sideText('From');
    if(lblTo)   lblTo.textContent   = sideText('To');
    if(lblKm)   lblKm.textContent   = distLabel().toUpperCase();
    if(lblVol)  lblVol.textContent  = volText(s.h);
    /* Quantité TOTALE des éléments sélectionnés en B-2 (ticket). */
    const lblArt = $('lblArt');
    if(lblArt) lblArt.textContent = inv.count > 0
      ? inv.count + (isEn() ? (inv.count > 1 ? ' items' : ' item')
                            : (inv.count > 1 ? ' articles' : ' article'))
      : '—';
    if(lblSvc)  lblSvc.textContent  = s.express ? (S?S.svx:'EXPRESS 24/48H') : (S?S.svf:'FLEX ≤ 7 J');
    const lblDate = $('lblDate');
    if(lblDate) lblDate.textContent = (s.express?(S?S.d1:'J+1 · '):(S?S.d7:'J+7 · ')) + fmtDate(s.express?1:7);
    if(prioStamp) prioStamp.classList.toggle('on', s.express);
    const volOut = $('volOut');
    if(volOut){
      const v = volText(s.h);
      volOut.innerHTML = esc(v||'—').replace(/\s*m³\s*/i,'<small> m³</small>');
    }
    if(btnWa) btnWa.href = (D && D.waLink) ? D.waLink(quickMsg(s)) : '#';
    /* Étape suivante du parcours : compléter la demande (02). */
    if(btnSpace) btnSpace.setAttribute('href', '#demande');
    return s;
  }
  function setOpt(id, val){
    const el = form.querySelector('input[type=checkbox][data-id="'+id+'"]');
    if(el) el.checked = val;
  }
  function wireServiceLevel(){
    form.querySelectorAll('input[name=svcLevel]').forEach(function(r){
      r.addEventListener('change', function(){
        if(this.value === 'standard'){
          setOpt('packing', false); setOpt('unpack', false);
        } else if(this.value === 'complet'){
          setOpt('packing', true); setOpt('unpack', true);
        } else if(this.value === 'premium'){
          setOpt('packing', true); setOpt('unpack', true);
          setOpt('assurance', true); setOpt('manutention', true);
        }
        updateQuote();
      });
    });
  }

  if(btnWa) btnWa.addEventListener('click', function(){ /* href déjà à jour */ });
  if(btnCopy) btnCopy.addEventListener('click', function(){
    const txt = quickMsg(readState());
    const done = function(){ if(D && D.toast) D.toast(isEn()?'Quote copied!':'Devis copié !', isEn()?'Paste it into WhatsApp or your notes.':'Collez-le dans WhatsApp ou vos notes.'); };
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(done).catch(function(){
      const ta = document.createElement('textarea'); ta.value = txt;
      ta.style.position='fixed'; ta.style.opacity='0';
      document.body.appendChild(ta); ta.select();
      try{ document.execCommand('copy'); done(); }catch(e){}
      ta.remove(); });
    }else{
      const ta = document.createElement('textarea'); ta.value = txt;
      ta.style.position='fixed'; ta.style.opacity='0';
      document.body.appendChild(ta); ta.select();
      try{ document.execCommand('copy'); done(); }catch(e){}
      ta.remove();
    }
  });
  if(btnSpace) btnSpace.addEventListener('click', saveDraft);

  /* ---- Formulaire détaillé (#fullForm) — étape (02) du parcours ---- */
  /* Tous les champs requis doivent être remplis (téléphone : 10
     chiffres minimum) et la case APDP cochée pour activer « Suivre
     ma demande — créer mon espace ». « Précisions » reste optionnel.
     À la validation : récapitulatif complet enregistré pour l'espace
     client (localStorage « dec-recap »), application e-mail du client
     ouverte pré-remplie vers le Gmail de DEC (mailto), puis création
     de compte / espace client où le récap pré-remplit la demande. */
  const fullForm = document.getElementById('fullForm');
  if(fullForm){
    const dateI = document.getElementById('fDate');
    if(dateI){ const t = new Date(); t.setDate(t.getDate()+1); dateI.min = t.toISOString().slice(0,10); }
    const fld = function(id){ return document.getElementById(id); };
    const fName = fld('fName'), fPhone = fld('fPhone'), fConsent = fld('fConsent');
    const wName = fld('wName'), wPhone = fld('wPhone'), wConsent = fld('wConsent'), wDate = fld('wDate');
    const btnGo = fld('btnGoSpace');

    /* Verrou du bouton : nom + téléphone (10 chiffres min.) + date + APDP. */
    function fieldOk(){
      const okName  = !!(fName && fName.value.trim().length >= 2);
      const okPhone = !!(fPhone && fPhone.value.replace(/\D/g,'').length >= 10);
      const okDate  = !!(dateI && dateI.value);
      const okC     = !!(fConsent && fConsent.checked);
      return { okName:okName, okPhone:okPhone, okDate:okDate, okC:okC,
               all: okName && okPhone && okDate && okC };
    }
    function markBad(st){
      if(wName)    wName.classList.toggle('bad', !st.okName);
      if(wPhone)   wPhone.classList.toggle('bad', !st.okPhone);
      if(wDate)    wDate.classList.toggle('bad', !st.okDate);
      if(wConsent) wConsent.classList.toggle('bad', !st.okC);
    }
    function gate(){
      const st = fieldOk();
      if(btnGo) btnGo.disabled = !st.all;
      return st;
    }
    fullForm.addEventListener('input',  function(){ gate(); saveDraft(); });
    fullForm.addEventListener('change', function(){ gate(); saveDraft(); });

    /* Récapitulatif complet — repris tel quel dans l'espace client. */
    function buildRecap(){
      const s = readState();
      const date = dateI ? dateI.value : '';
      let dateTxt = '—';
      if(date){ try{ dateTxt = new Intl.DateTimeFormat(loc(),{weekday:'long',day:'numeric',month:'long'}).format(new Date(date+'T12:00:00')); }catch(err){ dateTxt = date; } }
      const slotEl = fullForm.querySelector('input[name=slot]:checked');
      const liftF  = fullForm.querySelector('input[name=liftFrom]:checked');
      const liftT  = fullForm.querySelector('input[name=liftTo]:checked');
      const fFl = $('fFromFloor'), tFl = $('fToFloor'), nt = $('fNotes');
      const hc  = s.h ? housingById(s.h.value) : null;
      const pts = (window.DEC_MAP && DEC_MAP.points) ? DEC_MAP.points() : null;
      const pt  = function(p){ return (p && typeof p.lat === 'number' && typeof p.lng === 'number') ? { lat:+p.lat.toFixed(5), lng:+p.lng.toFixed(5) } : null; };
      return {
        ref: REF, ts: Date.now(),
        name: fName ? fName.value.trim() : '',
        phone: fPhone ? fPhone.value.trim() : '',
        housingId: s.h ? s.h.value : '',
        housingLabel: hc ? (isEn() ? (hc.labelEn||hc.label) : hc.label) : '',
        fromTxt: sideText('From'), toTxt: sideText('To'),
        fromRaw: sideRaw('From'), toRaw: sideRaw('To'),
        map: { from: pt(pts && pts.From), to: pt(pts && pts.To) },
        intl: s.intl, km: s.km, distTxt: distTxt(),
        vol: volText(s.h),
        invVol: inv.hasItems ? (Math.round(inv.vol*10)/10).toLocaleString(loc()) + ' m³' : '',
        invCount: inv.count, totalQty: inv.count,
        inventory: (inv.items||[]).map(function(it){
          return { id:it.id, fr:it.fr, en:it.en, vol:it.vol, qty:it.qty };
        }),
        express: s.express,
        total: s.total,   /* montant estimé FCFA — colonne estimated_price */
        opts: s.opts.slice(),
        dateWanted: date, dateTxt: dateTxt,
        slot: slotEl ? slotEl.value : '',
        fromFloor: fFl ? fFl.value : '',
        toFloor:   tFl ? tFl.value : '',
        liftTxt: (liftF || liftT) ? ('Départ : ' + (liftF ? liftF.value : '—') + ' · Arrivée : ' + (liftT ? liftT.value : '—')) : '',
        notes: (nt && nt.value.trim()) ? nt.value.trim() : ''
      };
    }

    fullForm.addEventListener('submit', async function(e){
      e.preventDefault();
      const st = gate(); markBad(st);
      if(!st.okName){ if(fName) fName.focus(); return; }
      if(!st.okPhone){ if(fPhone) fPhone.focus(); return; }
      if(!st.okDate){ if(dateI) dateI.focus(); return; }
      if(!st.okC){ if(fConsent) fConsent.focus(); return; }

      const rc = buildRecap();
      try{ localStorage.setItem('dec-recap', JSON.stringify(rc)); }catch(err){}
      saveDraft();

      const logged = (window.DEC_STORE && DEC_STORE.currentUser) ? DEC_STORE.currentUser() : null;
      const mailto = (window.DEC_STORE && DEC_STORE.mailtoRecap)
        ? DEC_STORE.mailtoRecap(rc)
        : 'mailto:demenagementexpresscotonou@gmail.com';

      /* Envoi direct au backend Vercel — route POST /api/devis
         (dossier dec-benin-backend/, même domaine : même origine).
         Si le backend n'est pas encore branché (site statique seul),
         réseau lent ou maintenance : on retombe proprement sur le
         mailto pré-rempli, comportement historique conservé. */
      async function postDevis(){
        try{
          if(typeof fetch !== 'function') return null;
          const ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
          const timer = ctrl ? setTimeout(function(){ ctrl.abort(); }, 8000) : null;
          const res = await fetch('api/devis', {
            method:'POST',
            headers:{ 'Content-Type':'application/json' },
            body: JSON.stringify({
              nom: rc.name, telephone: rc.phone,
              depart: rc.fromTxt, arrivee: rc.toTxt,
              dateDemenagement: rc.dateWanted, typeLogement: rc.housingId,
              avecEmballage: (rc.opts||[]).indexOf('packing') >= 0,
              commentaire: rc.notes,
              /* Extras tolérés par l'API (colonne jsonb « extras ») : */
              ref: rc.ref, km: rc.km, intl: !!rc.intl,
              vol: rc.invVol || rc.vol, totalQty: rc.totalQty, inventaire: rc.inventory,
              service: rc.express === false ? 'flex' : 'express',
              options: rc.opts, creneau: rc.slot,
              etageDepart: rc.fromFloor, etageArrivee: rc.toFloor, ascenseur: rc.liftTxt
            }),
            signal: ctrl ? ctrl.signal : undefined
          });
          if(timer) clearTimeout(timer);
          if(!res.ok) return null;
          const j = await res.json().catch(function(){ return null; });
          return (j && j.success) ? j : null;
        }catch(err){ return null; }
      }

      /* Enregistrement CRM (Supabase) : insère la demande dans la table
         quote_requests AVANT toute redirection. En cas d'échec (réseau,
         maintenance, garde anti-spam) : retour 'ko' et le parcours
         habituel (backend Vercel puis mailto) continue — RIEN n'est
         jamais bloqué pour le client. */
      async function saveDevisToSupabase(rec){
        try{
          const SB = window.DEC_SUPABASE;
          if(!SB || !SB.url || !SB.anonKey || typeof fetch !== 'function') return 'off';
          const m3 = parseFloat(String(rec.invVol || rec.vol || '')
            .replace(/[^\d.,]/g,'').replace(',','.')) || null;
          const row = {
            reference:       rec.ref || null,
            client_name:     rec.name,
            phone:           rec.phone,
            departure_city:  rec.fromTxt || '—',
            arrival_city:    rec.toTxt || '—',
            service_type:    rec.express === false ? 'flex' : 'express',
            estimated_price: (typeof rec.total === 'number') ? Math.round(rec.total) : 0,
            estimated_volume:m3,
            details: {
              service:      rec.express === false ? 'flex' : 'express',
              vol:          rec.invVol || rec.vol || '',
              options:      rec.opts || [],
              inventaire:   rec.inventory || [],
              dateWanted:   rec.dateWanted || '',
              slot:         rec.slot || '',
              km:           (typeof rec.km === 'number') ? rec.km : null,
              intl:         !!rec.intl,
              housingLabel: rec.housingLabel || '',
              fromFloor:    rec.fromFloor || '',
              toFloor:      rec.toFloor || '',
              liftTxt:      rec.liftTxt || '',
              totalQty:     rec.totalQty || 0,
              langue:       loc()
            }
          };
          const ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
          const timer = ctrl ? setTimeout(function(){ ctrl.abort(); }, 6000) : null;
          const res = await fetch(SB.url + '/rest/v1/quote_requests', {
            method:'POST',
            headers:{
              'Content-Type': 'application/json',
              'apikey': SB.anonKey,
              'Authorization': 'Bearer ' + SB.anonKey,
              'Prefer': 'return=minimal'
            },
            body: JSON.stringify(row),
            signal: ctrl ? ctrl.signal : undefined
          });
          if(timer) clearTimeout(timer);
          return res.ok ? 'ok' : 'ko';
        }catch(err){ return 'ko'; }
      }

      const okBox = document.getElementById('fOk');
      if(btnGo) btnGo.disabled = true;
      /* Backend Vercel + CRM Supabase en parallèle : les deux tentatives
         sont bornées par leur timeout, aucune ne bloque l'autre. */
      const outcomes = await Promise.all([postDevis(), saveDevisToSupabase(rc)]);
      const apiRes = outcomes[0];
      const sbOk   = outcomes[1] === 'ok';

      if((apiRes || sbOk) && okBox){
        /* Succès : demande enregistrée (CRM et/ou backend) — l'équipe DEC
           la voit arriver, pas d'étape supplémentaire pour le client. */
        okBox.innerHTML = '<svg class="ico"><use href="#ic-check"/></svg><span><b>'
          + (isEn() ? 'Request sent — reference ' : 'Demande transmise — référence ')
          + esc((apiRes && apiRes.ref) || REF) + '.</b><br>'
          + (isEn()
            ? 'Thank you! The DEC team will call you back on WhatsApp within about 30 minutes. '
            : 'Merci ! Léquipe DEC vous rappelle sur WhatsApp d’ici une trentaine de minutes. ')
          + '<a href="' + (logged ? 'espace-client.html#nouvelle' : 'connexion.html#inscription') + '">'
          + (logged ? (isEn() ? 'Open my client area' : 'Ouvrir mon espace client')
                    : (isEn() ? 'Create my client area' : 'Créer mon espace client'))
          + '</a></span>';
        okBox.hidden = false;
        try{ okBox.scrollIntoView({ behavior:'smooth', block:'center' }); }catch(err){}
        if(D && D.toast) D.toast(isEn() ? 'Request sent!' : 'Demande envoyée !',
          isEn() ? 'The DEC team will contact you on WhatsApp.'
                 : 'Léquipe DEC vous contacte sur WhatsApp.');
        if(btnGo) btnGo.disabled = false;
        setTimeout(function(){
          window.location.href = logged ? 'espace-client.html#nouvelle' : 'connexion.html#inscription';
        }, 2600);
        return;
      }

      /* Fallback mailto : appli e-mail du client pré-remplie vers DEC. */
      if(okBox){
        okBox.innerHTML = '<svg class="ico"><use href="#ic-check"/></svg><span><b>'
          + (isEn() ? 'Request saved — reference ' : 'Demande enregistrée — référence ')
          + esc(REF) + '.</b><br>'
          + (isEn()
            ? 'Your email app just opened with the full recap pre-filled to DEC — press <b>Send</b> to deliver it. Then create your account: the recap is waiting in your client area. '
            : 'Votre application e-mail vient de s’ouvrir avec le récapitulatif complet pré-rempli vers DEC — appuyez sur <b>Envoyer</b> pour le transmettre. Créez ensuite votre espace : le récapitulatif vous y attend. ')
          + '<a href="' + esc(mailto) + '">' + (isEn() ? 'Resend the email' : 'Renvoyer l’e-mail') + '</a></span>';
        okBox.hidden = false;
        try{ okBox.scrollIntoView({ behavior:'smooth', block:'center' }); }catch(err){}
      }
      if(D && D.toast) D.toast(isEn() ? 'Request ready!' : 'Demande prête !',
        isEn() ? 'Your email app opened — press Send, then create your account.'
               : 'Votre appli e-mail s’est ouverte — appuyez sur Envoyer, puis créez votre espace.');

      /* 1. appli e-mail du client pré-remplie vers le Gmail de DEC ;
         2. puis enchaînement vers création de compte / espace client. */
      window.location.href = mailto;
      setTimeout(function(){
        window.location.href = logged ? 'espace-client.html#nouvelle' : 'connexion.html#inscription';
      }, 2200);
    });
  }

  /* ---- Événements des modules carte / inventaire ---- */
  document.addEventListener('dec:route-km', function(e){
    const d = e.detail || {};
    mapKm = (typeof d.km === 'number' && isFinite(d.km)) ? d.km : null;
    mapSrc = d.src || null;
    updateQuote();
  });
  document.addEventListener('dec:inventory-change', function(e){
    const d = e.detail || {};
    inv = { vol:+(d.vol||0), count:+(d.count||0), hasItems:!!d.hasItems,
            items:Array.isArray(d.items) ? d.items : [] };
    updateQuote();
  });
  form.addEventListener('change', function(e){
    if(e.target && e.target.name === 'housing') emitHousing();
  });

  /* ---- BOOT COMPLET ---- */
  wireSide('From'); wireSide('To');
  if(routeDraft){
    applyDraftRoute();
  }else{
    preset('From','Cotonou'); preset('To','Abomey-Calavi');
  }
  form.addEventListener('change', updateQuote);
  if(D && D.onLangChange) D.onLangChange(function(){ renderHousing(); renderOpts(); updateQuote(); });
  if(window.DEC_STORE && window.DEC_STORE.on) window.DEC_STORE.on(function(){ updateQuote(); });
  renderHousing(); renderOpts(); updateQuote(); wireServiceLevel();
  emitHousing();       /* charge l'inventaire type du logement précoché */
  emitRouteChange(); /* la carte géocode aussi le défaut Cotonou → Calavi */
}
if(document.readyState === 'loading'){ document.addEventListener('DOMContentLoaded', boot); } else boot();
})();
