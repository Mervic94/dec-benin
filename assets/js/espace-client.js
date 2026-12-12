/* ============================================================
   DEC — espace-client.js v3
   Backoffice CLIENT (espace-client.html) :
   - Tableau de bord : statistiques + demande en cours + parcours.
   - Nouvelle demande : envoi au support DEC, PRÉ-REMPLIE par le
     récapitulatif complet du parcours d'estimation (devis.html :
     localStorage « dec-recap », sinon sessionStorage « dec-draft »)
     : inventaire avec quantités, distance, créneau, étages…
     À l'envoi : demande enregistrée + e-mail automatique pré-rempli
     vers le Gmail de DEC (mailto) — il ne reste qu'à appuyer sur
     « Envoyer » dans l'appli mail du client.
   - Mes demandes : suivi étape par étape + devis + acceptation,
     inventaire détaillé avec quantités, « Renvoyer par e-mail ».
   - Suppression d'une demande : bouton « Supprimer » sur chaque
     demande → modale de confirmation → OK → suppression réelle.
   - Messagerie : un fil par demande avec le support.
   - Profil : coordonnées + mot de passe.
   Dépend de assets/js/store.js (DEC_STORE) et config.js.
   ============================================================ */
(function(){
'use strict';
function boot(){
  const S = window.DEC_STORE;
  if(!S) return;
  const start = function(){
    const user = S.requireAuth('client');
    if(!user) return;
    const L = function(){ return (window.DEC && DEC.LANG()==='en') ? 'en' : 'fr'; };
    const esc = S.esc;
    let currentView = 'home';
    let openThread  = null;

    document.getElementById('hiName').textContent =
      (L()==='en' ? 'Hello, ' : 'Bonjour, ') + user.name;

    /* ---------- Navigation entre vues ---------- */
    const views = document.querySelectorAll('.bo-view');
    const navs  = document.querySelectorAll('.bo-nav a[data-view]');
    function show(view, hash){
      currentView = view;
      views.forEach(function(v){ v.hidden = (v.id !== 'view-'+view); });
      navs.forEach(function(a){ a.classList.toggle('on', a.dataset.view === view); });
      if(hash !== false && location.hash !== '#'+view){
        try{ history.replaceState(null,'','#'+view); }catch(e){}
      }
      if(view === 'home') renderHome();
      if(view === 'demandes') renderRequests();
      if(view === 'messagerie') renderThreads();
      if(view === 'profil') renderProfile();
      window.scrollTo({top:0, behavior:'auto'});
    }
    navs.forEach(function(a){
      a.addEventListener('click', function(e){ e.preventDefault(); show(a.dataset.view); });
    });
    document.getElementById('btnLogout').addEventListener('click', function(e){
      e.preventDefault(); S.logout(); location.replace('index.html');
    });

    /* ---------- Briques d'affichage ---------- */
    function badge(r){
      const st = S.STATUS[r.status] || {fr:r.status, en:r.status};
      const cls = { 'recue':'s-recue','visite':'s-visite','visite-faite':'s-visite-faite',
                    'devis-envoye':'s-devis','devis-accepte':'s-accepte','termine':'s-accepte',
                    'annulee':'s-annulee' }[r.status];
      return '<span class="bo-badge '+cls+'">'+esc(L()==='en'?st.en:st.fr)+'</span>';
    }
    function timeline(r){
      if(r.status === 'annulee'){
        return '<div class="bo-ko" style="margin-top:10px">'+(L()==='en'?'This request is cancelled.':'Cette demande est annulée.')+'</div>';
      }
      const idx = S.STEPS.indexOf(r.status);
      return '<div class="bo-steps">' + S.STEPS.map(function(k, i){
        const st = S.STATUS[k];
        const state = i < idx ? 'done' : (i === idx ? 'now' : '');
        return '<div class="bo-step '+state+'"><span class="bo-dot">'+(i<idx?'✓':i+1)+'</span>'+
          '<div><b>'+esc(L()==='en'?st.en:st.fr)+'</b></div></div>';
      }).join('') + '</div>';
    }
    function quoteBox(r){
      if(!r.quote) return '';
      const q = r.quote;
      let h = '<div class="bo-quote-box">'+
        '<div style="font-family:var(--mono);font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:#137A41">'+
        (L()==='en'?'Firm quote — received ':'Devis ferme — reçu le ')+S.fmtDateTime(q.sentAt)+'</div>'+
        '<div class="q-amt">'+S.money(q.amount)+' <small>FCFA</small></div>'+
        '<div class="q-meta">'+(L()==='en'?'Valid for':'Validité')+' : '+q.validity+' '+
        (L()==='en'?(q.validity>1?'days':'day'):(q.validity>1?'jours':'jour'))+
        (q.detail ? ' · '+esc(q.detail) : '')+'</div>';
      if(r.status === 'devis-envoye'){
        h += '<div class="bo-actions" style="margin-top:12px">'+
          '<button class="btn btn-solid" type="button" data-accept="'+r.id+'">'+
          (L()==='en'?'Accept this quote':'J\'accepte ce devis')+'</button></div>';
      }
      if(r.status === 'devis-accepte'){
        h += '<div style="margin-top:10px;font-weight:700;color:#137A41">'+
          (L()==='en'?'Quote accepted — DEC will confirm your slot shortly.':'Devis accepté — DEC vous confirme le créneau très vite.')+'</div>';
      }
      return h + '</div>';
    }
    function visitBox(r){
      if(!r.visit) return '';
      return '<div style="background:var(--gold-soft);border:1.5px dashed var(--gold);border-radius:12px;padding:14px 16px;margin-top:12px;font-size:14px">'+
        '<b>'+(L()==='en'?'Technical visit':'Visite technique')+'</b><br>'+
        S.fmtDate(r.visit.date)+' — '+esc(r.visit.time||'')+
        (r.visit.place ? '<br>'+(L()==='en'?'Place':'Lieu')+' : '+esc(r.visit.place) : '')+
        (r.visit.note ? '<br><span style="font-size:13px">'+esc(r.visit.note)+'</span>' : '')+
        '</div>';
    }
    function requestCard(r, withDetail){
      const svc = { standard:'Standard', complet:'Complet', premium:'Premium' };
      const t = L()==='en';
      const inv = S.invText(r.inventory);
      let h = '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">'+
        '<b style="font-family:var(--mono)">REF · '+esc(r.ref)+'</b>'+badge(r)+
        '<span style="margin-left:auto;font-family:var(--mono);font-size:11px;color:var(--ink-soft)">'+S.fmtDate(r.createdAt)+'</span></div>'+
        '<dl class="bo-kv" style="margin-top:12px">'+
        '<dt>'+(t?'Route':'Trajet')+'</dt><dd>'+esc(r.from)+' → '+esc(r.to)+
          (r.dist ? ' · '+esc(r.dist) : (typeof r.km==='number' ? ' (≈ '+r.km+' km)' : ''))+'</dd>'+
        '<dt>'+(t?'Volume':'Volume')+'</dt><dd>'+esc(r.invVol||r.vol||'—')+
          (r.totalQty ? ' · '+r.totalQty+(t?(r.totalQty>1?' items':' item'):(r.totalQty>1?' articles':' article')) : '')+'</dd>'+
        (inv ? '<dt>'+(t?'Inventory':'Inventaire')+'</dt><dd>'+esc(inv)+'</dd>' : '')+
        '<dt>'+(t?'Housing':'Logement')+'</dt><dd>'+esc(r.housingLabel||'—')+'</dd>'+
        '<dt>Service</dt><dd>'+esc(svc[r.service]||r.service)+(r.express?' · Express 24/48h':' · Flex')+'</dd>'+
        (r.options && r.options.length ? '<dt>Options</dt><dd>'+esc(r.options.join(', '))+'</dd>' : '')+
        (r.slot ? '<dt>'+(t?'Slot':'Créneau')+'</dt><dd>'+esc(r.slot)+'</dd>' : '')+
        (r.fromFloor||r.toFloor ? '<dt>'+(t?'Floors':'Étages')+'</dt><dd>'+esc((r.fromFloor||'—')+' → '+(r.toFloor||'—'))+'</dd>' : '')+
        (r.lift ? '<dt>'+(t?'Lift':'Ascenseur')+'</dt><dd>'+esc(r.lift)+'</dd>' : '')+
        (r.phone ? '<dt>'+(t?'Phone':'Téléphone')+'</dt><dd>'+esc(r.phone)+'</dd>' : '')+
        (r.dateWanted ? '<dt>'+(t?'Wanted date':'Date souhaitée')+'</dt><dd>'+S.fmtDate(r.dateWanted)+'</dd>' : '')+
        (r.notes ? '<dt>'+(t?'Notes':'Précisions')+'</dt><dd>'+esc(r.notes)+'</dd>' : '')+
        '</dl>';
      if(withDetail){
        h += timeline(r) + visitBox(r) + quoteBox(r) +
        '<div class="bo-actions" style="margin-top:14px">'+
          '<button class="bo-btn primary" type="button" data-open-thread="'+r.id+'">'+
          (L()==='en'?'Open the conversation':'Ouvrir la conversation')+'</button>'+ 
          '<button class="bo-btn" type="button" data-mail="'+r.id+'">'+
          (L()==='en'?'Resend by email':'Renvoyer par e-mail')+'</button>'+ 
          '<button class="bo-btn danger" type="button" data-delete="'+r.id+'" data-ref="'+esc(r.ref)+'">'+
          (L()==='en'?'Delete this request':'Supprimer cette demande')+'</button>'+
        '</div>';
      }
      return h;
    }

    /* ---------- Tableau de bord ---------- */
    function renderHome(){
      const mine = S.listRequests({ userId:user.id });
      const unread = S.unreadCount('client', user.id);
      const quotes = mine.filter(function(r){ return r.status==='devis-envoye'||r.status==='devis-accepte'; }).length;
      const t = L()==='en';
      document.getElementById('homeStats').innerHTML =
        '<div class="bo-stat"><b>'+mine.length+'</b><span>'+(t?'My requests':'Mes demandes')+'</span><em></em></div>'+
        '<div class="bo-stat"><b>'+quotes+'</b><span>'+(t?'Quotes received':'Devis reçus')+'</span><em></em></div>'+
        '<div class="bo-stat"><b>'+unread+'</b><span>'+(t?'Unread messages':'Messages non lus')+'</span><em></em></div>';
      const box = document.getElementById('homeCurrent');
      if(!mine.length){
        box.innerHTML = '<h2>'+(t?'No request yet':'Aucune demande pour le moment')+'</h2>'+
          '<p class="bo-sub">'+(t?'Send your first estimation request — DEC answers with a technical visit and a firm quote.':'Envoyez votre première demande d\'estimation — DEC répond par une visite technique puis un devis ferme.')+'</p>'+
          '<button class="btn btn-solid" type="button" data-goto="nouvelle">'+(t?'Create my request':'Créer ma demande')+'</button>';
      }else{
        const r = mine[0];
        box.innerHTML = '<h2>'+(t?'Latest request':'Dernière demande')+' · '+esc(r.ref)+'</h2>'+
          '<p class="bo-sub">'+(t?'Where things stand right now.':'Où en est votre demande aujourd\'hui.')+'</p>'+
          requestCard(r, true);
      }
      const how = document.getElementById('homeHow');
      const steps = t
        ? ['You send your estimation request.','DEC schedules the technical visit of your place.','After the visit you receive the firm quote — in this inbox and by email.','You accept: DEC confirms the slot. 30% on booking, balance on delivery.']
        : ['Vous transmettez votre demande d\'estimation.','DEC programme la visite technique du lieu à déménager.','Après la visite, vous recevez le devis ferme — dans cette messagerie et par e-mail.','Vous acceptez : DEC confirme le créneau. 30 % à la réservation, le solde à la livraison.'];
      how.innerHTML = steps.map(function(txt, i){
        return '<div class="bo-step done"><span class="bo-dot">'+(i+1)+'</span><div><b>'+esc(txt)+'</b></div></div>';
      }).join('');
    }

    /* ---------- Nouvelle demande ---------- */
    const P = (window.DEC_CONFIG && window.DEC_CONFIG.pricing) || {};
    const selHousing = document.getElementById('rqHousing');
    selHousing.innerHTML = '<option value="">—</option>' + (P.housing||[]).map(function(hb){
      return '<option value="'+esc(hb.id)+'" data-label="'+esc(hb.label)+'" data-vol="'+esc(hb.vol)+'">'+esc(hb.label)+' ('+esc(hb.vol)+')</option>';
    }).join('');
    let draft = null, recap = null, src = null;
    let recapInv = [], recapQty = 0, recapDist = '';
    try{ recap = JSON.parse(localStorage.getItem('dec-recap')||'null'); }catch(e){}
    try{ draft = JSON.parse(sessionStorage.getItem('dec-draft')||'null'); }catch(e){}
    src = recap || draft;
    const draftBox = document.getElementById('draftBox');
    if(src){
      const t = L()==='en';
      recapInv   = (recap && Array.isArray(recap.inventory)) ? recap.inventory
                 : (draft && Array.isArray(draft.inventory)) ? draft.inventory : [];
      recapQty   = (recap && Number(recap.totalQty)) || (draft && Number(draft.invCount)) || 0;
      recapDist  = (recap && recap.distTxt) || (draft && typeof draft.km === 'number' ? '≈ '+draft.km+' km' : '');
      const fromTxt = recap ? recap.fromTxt : (draft ? draft.from : '');
      const toTxt   = recap ? recap.toTxt   : (draft ? draft.to   : '');
      const invTxt  = S.invText(recapInv);
      const volTxt  = (recap && recap.invVol) || (draft && draft.invVol) || '';
      let html = '<b>'+(t?'Your estimate was carried over — full recap:':'Votre estimation a été reprise — récapitulatif complet :')+'</b>'+
        '<dl class="bo-kv" style="margin-top:8px">'+
        '<dt>'+(t?'Reference':'Référence')+'</dt><dd>'+esc(src.ref||'—')+'</dd>'+
        '<dt>'+(t?'Route':'Trajet')+'</dt><dd>'+esc(fromTxt)+' → '+esc(toTxt)+(recapDist ? ' · '+esc(recapDist) : '')+'</dd>'+
        '<dt>'+(t?'Volume':'Volume')+'</dt><dd>'+esc(volTxt||'—')+
          (recapQty ? ' · '+recapQty+(t?(recapQty>1?' items':' item'):(recapQty>1?' articles':' article')) : '')+'</dd>'+
        (invTxt ? '<dt>'+(t?'Inventory (per item)':'Inventaire (par article)')+'</dt><dd>'+esc(invTxt)+'</dd>' : '')+
        (draft && draft.options && draft.options.length ? '<dt>Options</dt><dd>'+esc(draft.options.join(', '))+'</dd>' : '')+
        (recap && recap.slot ? '<dt>'+(t?'Slot':'Créneau')+'</dt><dd>'+esc(recap.slot)+'</dd>' : '')+
        (recap && (recap.fromFloor||recap.toFloor) ? '<dt>'+(t?'Floors':'Étages')+'</dt><dd>'+esc((recap.fromFloor||'—')+' → '+(recap.toFloor||'—'))+'</dd>' : '')+
        (recap && recap.liftTxt ? '<dt>'+(t?'Lift':'Ascenseur')+'</dt><dd>'+esc(recap.liftTxt)+'</dd>' : '')+
        (recap && recap.name ? '<dt>'+(t?'Name':'Nom')+'</dt><dd>'+esc(recap.name)+'</dd>' : '')+
        (recap && recap.phone ? '<dt>'+(t?'Phone':'Téléphone')+'</dt><dd>'+esc(recap.phone)+'</dd>' : '')+
        (recap && recap.notes ? '<dt>'+(t?'Notes':'Précisions')+'</dt><dd>'+esc(recap.notes)+'</dd>' : '')+
        '</dl>'+
        '<span style="font-size:12.5px">'+(t?'Check the details below, then send — an email pre-filled to DEC opens automatically.':'Vérifiez les informations ci-dessous puis envoyez — un e-mail pré-rempli vers DEC s’ouvre automatiquement.')+'</span>';
      draftBox.hidden = false;
      draftBox.innerHTML = html;
      if(src.housingId) selHousing.value = src.housingId;
      if(fromTxt) document.getElementById('rqFrom').value = fromTxt;
      if(toTxt)   document.getElementById('rqTo').value = toTxt;
      if(src.dateWanted) document.getElementById('rqDate').value = src.dateWanted;
      const notesTxt = (recap && recap.notes) || (draft && draft.notes);
      if(notesTxt) document.getElementById('rqNotes').value = notesTxt;
      if(draft && draft.service){
        const r = document.querySelector('input[name=rqService][value="'+draft.service+'"]');
        if(r) r.checked = true;
      }
      if((recap && recap.express === false) || (draft && draft.express === false)){
        const r = document.querySelector('input[name=rqSpeed][value="flex"]');
        if(r) r.checked = true;
      }
    }
    document.getElementById('rqDate').min = new Date().toISOString().slice(0,10);
    document.getElementById('formRequest').addEventListener('submit', function(e){
      e.preventDefault();
      const from = document.getElementById('rqFrom'), to = document.getElementById('rqTo'),
            consent = document.getElementById('rqConsent');
      const okFrom = from.value.trim().length >= 3;
      const okTo   = to.value.trim().length >= 3;
      const okH    = !!selHousing.value;
      document.getElementById('wRqFrom').classList.toggle('bad', !okFrom);
      document.getElementById('wRqTo').classList.toggle('bad', !okTo);
      document.getElementById('wRqHousing').classList.toggle('bad', !okH);
      document.getElementById('wRqConsent').classList.toggle('bad', !consent.checked);
      if(!okFrom){ from.focus(); return; }
      if(!okTo){ to.focus(); return; }
      if(!okH){ selHousing.focus(); return; }
      if(!consent.checked){ consent.focus(); return; }
      const opt = selHousing.selectedOptions[0];
      const svc = document.querySelector('input[name=rqService]:checked');
      const spd = document.querySelector('input[name=rqSpeed]:checked');
      const r = S.createRequest(user.id, {
        housingId: selHousing.value,
        housingLabel: opt ? opt.dataset.label : '',
        vol: opt ? opt.dataset.vol : '',
        from: from.value.trim(), to: to.value.trim(),
        km: src && typeof src.km === 'number' ? src.km : null,
        intl: !!(src && src.intl),
        service: svc ? svc.value : 'standard',
        express: !spd || spd.value === 'express',
        options: (recap && recap.opts) ? recap.opts.slice() : (draft && draft.options ? draft.options.slice() : []),
        inventory: recapInv.slice(),
        totalQty: recapQty,
        invVol: (recap && recap.invVol) || (draft && draft.invVol) || '',
        dist: recapDist,
        slot: recap && recap.slot ? recap.slot : '',
        fromFloor: recap && recap.fromFloor ? recap.fromFloor : '',
        toFloor:   recap && recap.toFloor   ? recap.toFloor   : '',
        lift:      recap && recap.liftTxt   ? recap.liftTxt   : '',
        clientName: (recap && recap.name) || user.name,
        phone:      (recap && recap.phone) || user.phone,
        dateWanted: document.getElementById('rqDate').value || '',
        notes: document.getElementById('rqNotes').value,
        ref: src ? src.ref : null
      });
      sessionStorage.removeItem('dec-draft');
      try{ localStorage.removeItem('dec-recap'); }catch(e){}
      recap = null; draft = null; src = null; recapInv = []; recapQty = 0; recapDist = '';
      draftBox.hidden = true;
      const ok = document.getElementById('rqOk');
      ok.innerHTML = '<b>'+(L()==='en'?'Request sent!':'Demande envoyée !')+'</b> '+(L()==='en'?'Reference:':'Référence :')+' '+esc(r.ref)+'. '+
        (L()==='en'?'DEC received it and will schedule the technical visit — follow everything in "My requests". An email pre-filled to DEC just opened — press Send to deliver the recap.':'DEC l\'a reçue et programmera la visite technique — suivez tout dans « Mes demandes ». Un e-mail pré-rempli vers DEC vient de s\'ouvrir — appuyez sur « Envoyer » pour transmettre le récapitulatif.');
      ok.hidden = false;
      /* E-mail automatique : appli mail du client ouverte, pré-remplie
         vers le Gmail de DEC, prête à envoyer. */
      const mailto = S.mailtoRequest(r.id);
      if(mailto) window.location.href = mailto;
      e.target.reset();
      selHousing.value = '';
      renderHome();
      setTimeout(function(){ show('demandes'); }, 900);
    });

    /* ---------- Mes demandes ---------- */
    function renderRequests(){
      const box = document.getElementById('reqList');
      const mine = S.listRequests({ userId:user.id });
      if(!mine.length){
        box.innerHTML = '<div class="bo-empty">'+(L()==='en'?'No request yet — create your first one.':'Aucune demande — créez la première depuis « Nouvelle demande ».')+'</div>';
        return;
      }
      box.innerHTML = mine.map(function(r){ return '<div class="bo-card">'+requestCard(r, true)+'</div>'; }).join('');
    }

    /* ---------- Messagerie ---------- */
    function renderThreads(){
      const list = S.threads('client', user.id);
      const box = document.getElementById('threadList');
      const unread = S.unreadCount('client', user.id);
      const b = document.getElementById('unreadBadge');
      b.hidden = !unread; b.textContent = unread;
      if(!list.length){
        box.innerHTML = '<div class="bo-empty">'+(L()==='en'?'Threads appear with your first request.':'Les discussions apparaissent avec votre première demande.')+'</div>';
        document.getElementById('threadBox').innerHTML = '';
        return;
      }
      box.innerHTML = list.map(function(t){
        return '<button type="button" class="bo-thread-row'+(openThread===t.request.id?' on':'')+'" data-thread="'+t.request.id+'">'+
          '<span class="tr-ref">'+esc(t.request.ref)+'</span>'+
          '<span class="tr-last">'+(t.last ? esc(t.last.text).slice(0,70) : '—')+'</span>'+
          (t.unread ? '<span class="tr-unread">'+t.unread+'</span>' : '')+'</button>';
      }).join('');
      if(openThread) renderThread(openThread);
    }
    /* ---------- Avis client (après déménagement terminé) ----------
       Quand la demande est au statut « termine », la messagerie
       propose UNE SEULE FOIS de laisser un avis public. Oui →
       formulaire (note 1–5 + prénom/initiale + texte ≤ 400 car +
       consentement) → POST /api/avis (publication automatique sur
       la page Réalisations). Sans backend disponible → repli
       WhatsApp pré-rempli, DEC publie l'avis à réception. Non →
       on ne repropose jamais.                                        */
    function starsHtml(note){
      let h = '';
      for(let i=1;i<=5;i++){
        h += '<button type="button" data-note="'+i+'" aria-label="'+i+'/5" style="background:none;border:0;cursor:pointer;font-size:27px;line-height:1;padding:2px 3px;color:'+(i<=note?'var(--gold)':'#D8CCC2')+'">★</button>';
      }
      return h;
    }
    function avisBlock(r){
      if(r.status !== 'termine') return '';
      const t = L()==='en';
      if(r.avisStatut === 'refuse') return '';
      if(r.avisStatut === 'donne'){
        return '<div class="bo-ok" style="margin:14px 0"><b>'+(t?'Thank you for your review!':'Merci pour votre avis !')+'</b> '+
          (t?'You can read it on our Realisations page.':'Vous pourrez le relire sur notre page Réalisations.')+
          ' <a href="realisations.html#avis" style="font-weight:700">'+(t?'Open the reviews':'Ouvrir les avis')+' →</a></div>';
      }
      return '<div id="avisCard" style="background:var(--gold-soft);border:1.5px dashed var(--gold);border-radius:14px;padding:16px 18px;margin:14px 0">'+
        '<b>'+(t?'Your move is completed — one last favour?':'Votre déménagement est terminé — un dernier service ?')+'</b>'+
        '<p style="font-size:14px;margin:6px 0 12px">'+(t?
          'Would you like to leave a public review? It appears on our Realisations page and reassures future clients. First name + initial only — never your phone number.':
          'Souhaitez-vous laisser un avis public ? Il apparaît sur notre page Réalisations et rassure les futurs clients. Prénom + initiale uniquement — jamais votre numéro de téléphone.')+'</p>'+
        '<div class="bo-actions" style="margin:0">'+
          '<button class="btn btn-solid" type="button" id="avisYes">'+(t?'Yes, I leave a review':'Oui, je laisse un avis')+'</button>'+
          '<button class="bo-btn" type="button" id="avisNo">'+(t?'No, thanks':'Non merci')+'</button>'+
        '</div></div>';
    }
    function avisForm(r){
      const t = L()==='en';
      return '<div id="avisForm" style="background:var(--gold-soft);border:1.5px dashed var(--gold);border-radius:14px;padding:16px 18px;margin:14px 0">'+
        '<b>'+(t?'Your review of DEC':'Votre avis sur DEC')+'</b>'+
        '<div style="margin:10px 0 2px" id="avisStars">'+starsHtml(0)+'</div>'+
        '<div class="f-field" style="margin-top:10px"><label for="avisNom">'+(t?'Name shown (first name + initial)':'Nom affiché (prénom + initiale)')+' *</label>'+
        '<input id="avisNom" maxlength="60" value="'+esc(user.name)+'" placeholder="'+(t?'Ex. Aïcha K.':'Ex. Aïcha K.')+'"></div>'+
        '<div class="f-field" style="margin-top:10px"><label for="avisTexte">'+(t?'Your review':'Votre avis')+' *</label>'+
        '<textarea id="avisTexte" maxlength="400" style="min-height:96px" placeholder="'+(t?'What went well? Teams, packing, timings… (30–400 characters)':'Qu\'est-ce qui s\'est bien passé ? Équipe, emballage, délais… (30 à 400 caractères)')+'"></textarea>'+
        '<span id="avisCount" style="font-size:12px;color:var(--ink-soft)">0 / 400</span></div>'+
        '<div class="f-field" style="margin-top:10px"><label style="display:flex;gap:8px;align-items:flex-start;font-size:13.5px">'+
        '<input type="checkbox" id="avisConsent" style="margin-top:3px">'+
        '<span>'+(t?'I authorise DEC to publish this review (first name + initial only, no contact details).':'J\'autorise DEC à publier cet avis (prénom + initiale uniquement, sans coordonnées).')+'</span></label></div>'+
        '<div class="bo-actions" style="margin-top:12px">'+
          '<button class="btn btn-solid" type="button" id="avisSend">'+(t?'Publish my review':'Publier mon avis')+'</button>'+
          '<button class="bo-btn" type="button" id="avisCancel">'+(t?'Cancel':'Annuler')+'</button>'+
        '</div>'+
        '<div id="avisMsg" class="bo-ko" style="margin-top:10px" hidden></div>'+
        '</div>';
    }
    function wireAvis(r){
      const card = document.getElementById('avisCard');
      if(card){
        card.querySelector('#avisYes').addEventListener('click', function(){
          const box = document.getElementById('avisCard');
          box.outerHTML = avisForm(r);
          wireAvisForm(r);
        });
        card.querySelector('#avisNo').addEventListener('click', function(){
          S.setAvis(r.id, 'refuse');
          if(window.DEC && DEC.toast) DEC.toast(
            L()==='en'?'All set':'C\'est noté',
            L()==='en'?'No problem — thank you for trusting DEC.':'Aucun problème — merci d\'avoir fait confiance à DEC.');
          renderThread(r.id);
        });
        return;
      }
      const form = document.getElementById('avisForm');
      if(form) wireAvisForm(r);
    }
    function wireAvisForm(r){
      const t = L()==='en';
      let note = 0;
      const stars = document.getElementById('avisStars');
      const txt   = document.getElementById('avisTexte');
      const count = document.getElementById('avisCount');
      stars.addEventListener('click', function(e){
        const b = e.target.closest('[data-note]');
        if(!b) return;
        note = Number(b.dataset.note);
        stars.innerHTML = starsHtml(note);
      });
      txt.addEventListener('input', function(){ count.textContent = txt.value.length + ' / 400'; });
      document.getElementById('avisCancel').addEventListener('click', function(){
        document.getElementById('avisForm').outerHTML = avisBlock(r);
        wireAvis(r);
      });
      document.getElementById('avisSend').addEventListener('click', async function(){
        const nom     = document.getElementById('avisNom').value.trim();
        const texte   = txt.value.trim();
        const consent = document.getElementById('avisConsent').checked;
        const msg     = document.getElementById('avisMsg');
        const bad = function(m){
          msg.textContent = m; msg.hidden = false;
        };
        if(!note)            return bad(t?'Choose a rating from 1 to 5 stars.':'Choisissez une note de 1 à 5 étoiles.');
        if(nom.length < 2)   return bad(t?'Enter the name to display (first name + initial).':'Indiquez le nom à afficher (prénom + initiale).');
        if(/\d{6,}/.test(nom)) return bad(t?'Please do not include phone numbers.':'N\'incluez pas de numéro de téléphone, s\'il vous plaît.');
        if(texte.length < 30)  return bad(t?'Your review is a bit short — 30 characters minimum.':'Votre avis est un peu court — 30 caractères minimum.');
        if(texte.length > 400) return bad(t?'400 characters maximum.':'400 caractères maximum.');
        if(!consent)           return bad(t?'Please tick the publication consent box.':'Cochez la case de consentement à la publication.');
        msg.hidden = true;
        const btn = document.getElementById('avisSend');
        btn.disabled = true;
        /* Publication automatique via l'API DEC (backend Vercel).
           Le ticket (référence) doit y être au statut « termine ». */
        try{
          const ctrl = new AbortController();
          const to = setTimeout(function(){ ctrl.abort(); }, 8000);
          const res = await fetch('api/avis', {
            method:'POST',
            headers:{ 'Content-Type':'application/json' },
            body: JSON.stringify({ ticketRef:r.ref, nom:nom, note:note, texte:texte }),
            signal: ctrl.signal
          });
          clearTimeout(to);
          const j = await res.json().catch(function(){ return {}; });
          if(res.ok && j.success){
            S.setAvis(r.id, 'donne', { via:'api', note:note });
            document.getElementById('avisForm').outerHTML = avisBlock(r);
            wireAvis(r);
            return;
          }
          /* Rejet métier (ex. ticket introuvable côté API) → repli WhatsApp */
          throw new Error((j && j.error) || 'api');
        }catch(e){
          /* Mode dégradé (backend absent ou indisponible) : WhatsApp
             pré-rempli — DEC publie l'avis dès réception. */
          const WA = (window.DEC_CONFIG && window.DEC_CONFIG.contact && window.DEC_CONFIG.contact.whatsapp) || '2290166355509';
          const waTxt = (t
            ? 'Hello DEC, here is my review of the move '+r.ref+' :'
            : 'Bonjour DEC, voici mon avis sur le déménagement '+r.ref+' :')+
            '\n'+nom+' — '+'★'.repeat(note)+'\n'+texte;
          const okgo = await S.confirmDialog({
            tone: 'primary',
            title: t ? 'Send via WhatsApp?' : 'Envoyer via WhatsApp ?',
            message: t
              ? 'Automatic publication is temporarily unavailable. Your review can be sent pre-filled on WhatsApp — DEC will publish it upon receipt.'
              : 'La publication automatique est momentanément indisponible. Votre avis peut être envoyé pré-rempli sur WhatsApp — DEC le publiera dès réception.',
            okLabel:     t ? 'Open WhatsApp' : 'Ouvrir WhatsApp',
            cancelLabel: t ? 'Try again later' : 'Réessayer plus tard'
          });
          btn.disabled = false;
          if(okgo){
            window.open('https://wa.me/'+WA+'?text='+encodeURIComponent(waTxt), '_blank', 'noopener');
            S.setAvis(r.id, 'donne', { via:'whatsapp', note:note });
            document.getElementById('avisForm').outerHTML = avisBlock(r);
            wireAvis(r);
          }
        }
      });
    }
    function renderThread(id){
      const r = S.getRequest(id);
      if(!r) return;
      S.markThreadRead(id, 'client');
      const msgs = S.listMessages(id);
      const box = document.getElementById('threadBox');
      box.innerHTML = '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">'+
          '<b style="font-family:var(--mono)">'+esc(r.ref)+'</b>'+badge(r)+'</div>'+
        '<div class="bo-thread" id="threadMsgs">'+msgs.map(function(m){
          const who = m.from==='support' ? 'support' : 'client';
          return '<div class="msg '+who+'">'+esc(m.text)+'<time>'+S.fmtDateTime(m.at)+'</time></div>';
        }).join('')+'</div>'+
        avisBlock(r)+
        '<div class="msg-input"><textarea id="msgText" placeholder="'+(L()==='en'?'Write to DEC support…':'Écrire au support DEC…')+'" aria-label="Message"></textarea>'+
        '<button class="btn btn-solid" type="button" id="msgSend">'+(L()==='en'?'Send':'Envoyer')+'</button></div>';
      const sc = document.getElementById('threadMsgs');
      sc.scrollTop = sc.scrollHeight;
      document.getElementById('msgSend').addEventListener('click', function(){
        const ta = document.getElementById('msgText');
        if(!ta.value.trim()) return;
        S.sendMessage(id, 'client', ta.value);
        renderThread(id); renderThreads();
      });
      wireAvis(r);
    }
    document.getElementById('threadList').addEventListener('click', function(e){
      const btn = e.target.closest('[data-thread]');
      if(!btn) return;
      openThread = btn.dataset.thread;
      renderThreads();
    });

    /* ---------- Profil ---------- */
    function renderProfile(){
      document.getElementById('pfName').value = user.name;
      document.getElementById('pfPhone').value = user.phone || '';
      document.getElementById('pfInfo').innerHTML =
        '<dt>E-mail</dt><dd>'+esc(user.email)+'</dd>'+
        '<dt>'+(L()==='en'?'Role':'Rôle')+'</dt><dd>'+(user.role==='admin'?'Support / Admin':'Client')+'</dd>'+
        '<dt>'+(L()==='en'?'Registered on':'Inscrit le')+'</dt><dd>'+S.fmtDate(user.createdAt)+'</dd>';
    }
    document.getElementById('formProfile').addEventListener('submit', function(e){
      e.preventDefault();
      const r = S.updateProfile(user.id, {
        name: document.getElementById('pfName').value,
        phone: document.getElementById('pfPhone').value
      });
      if(r.ok){
        user.name = r.user.name; user.phone = r.user.phone;
        document.getElementById('hiName').textContent = (L()==='en'?'Hello, ':'Bonjour, ')+user.name;
        document.getElementById('pfOk').hidden = false;
        if(window.DEC && DEC.renderAuthUI) DEC.renderAuthUI();
        setTimeout(function(){ document.getElementById('pfOk').hidden = true; }, 2500);
      }
    });
    document.getElementById('formPass').addEventListener('submit', async function(e){
      e.preventDefault();
      const oldP = document.getElementById('pfOld'), newP = document.getElementById('pfNew');
      const r = await S.changePassword(user.id, oldP.value, newP.value);
      document.getElementById('wPfOld').classList.toggle('bad', !!r && r.error && r.error.indexOf('actuel') >= 0);
      document.getElementById('wPfNew').classList.toggle('bad', !!r && r.error && r.error.indexOf('caract') >= 0);
      if(r.ok){
        document.getElementById('pwOk').hidden = false;
        oldP.value = newP.value = '';
        setTimeout(function(){ document.getElementById('pwOk').hidden = true; }, 2500);
      }
    });

    /* ---------- Actions globales (délégation) ---------- */
    document.querySelector('.bo-main').addEventListener('click', function(e){
      const goto = e.target.closest('[data-goto]');
      if(goto){ show(goto.dataset.goto); return; }
      const open = e.target.closest('[data-open-thread]');
      if(open){ openThread = open.dataset.openThread; show('messagerie', false); renderThreads(); return; }
      const mail = e.target.closest('[data-mail]');
      if(mail){
        const href = S.mailtoRequest(mail.dataset.mail);
        if(href) window.location.href = href;
        return;
      }
      const del = e.target.closest('[data-delete]');
      if(del){
        const delId  = del.dataset.delete;
        const delRef = del.dataset.ref || '';
        /* Demande de confirmation (modale) — la suppression n'est
           effectuée qu'après le bouton OK. */
        S.confirmDialog({
          tone: 'danger',
          title: L()==='en' ? 'Delete this request?' : 'Supprimer cette demande ?',
          message: L()==='en'
            ? 'Request '+delRef+' and its entire conversation will be permanently removed from your space. This action cannot be undone.'
            : 'La demande '+delRef+' et toute sa conversation seront définitivement supprimées de votre espace. Cette action est irréversible.',
          okLabel:     L()==='en' ? 'Yes, delete' : 'Oui, supprimer',
          cancelLabel: L()==='en' ? 'Keep it'     : 'Garder la demande'
        }).then(function(okay){
          if(!okay) return;
          S.deleteRequest(delId, 'client');
          if(openThread === delId) openThread = null;
          if(window.DEC && DEC.toast) DEC.toast(L()==='en'?'Request deleted':'Demande supprimée',
            L()==='en'?'The request and its conversation were removed.':'La demande et sa conversation ont bien été supprimées.');
          renderHome();
          if(currentView === 'demandes') renderRequests();
          if(currentView === 'messagerie') renderThreads();
        });
        return;
      }
      const accept = e.target.closest('[data-accept]');
      if(accept){
        S.acceptQuote(accept.dataset.accept);
        if(window.DEC && DEC.toast) DEC.toast(L()==='en'?'Quote accepted!':'Devis accepté !',
          L()==='en'?'DEC confirms your slot shortly.':'DEC vous confirme le créneau très vite.');
        renderRequests(); renderHome();
      }
    });

    /* ---------- Synchronisation entre onglets ---------- */
    S.on(function(ev){
      if(ev.type === 'external'){
        if(currentView === 'home') renderHome();
        if(currentView === 'demandes') renderRequests();
        if(currentView === 'messagerie') renderThreads();
        const unread = S.unreadCount('client', user.id);
        const b = document.getElementById('unreadBadge');
        b.hidden = !unread; b.textContent = unread;
      }
    });

    /* Vue initiale : #nouvelle, #messagerie ou tableau de bord */
    const h = location.hash.replace('#','');
    show(['nouvelle','demandes','messagerie','profil'].indexOf(h) >= 0 ? h : 'home', false);
  };

  if(S.ready()) start();
  else S.on(function(ev){ if(ev.type === 'ready') start(); });
}
if(document.readyState === 'loading'){ document.addEventListener('DOMContentLoaded', boot); } else boot();
})();
