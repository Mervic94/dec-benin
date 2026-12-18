/* ============================================================
   DEC — admin.js v2 (pont Supabase)
   Backoffice SUPPORT / ADMIN (admin.html) :
   - Tableau de bord : statistiques, visites à venir, dernières demandes.
   - Demandes : filtre, détail, parcours complet
       reçue → programmer la visite → visite effectuée
       → envoyer le devis (messagerie client + e-mail) → accepté.
   - Messagerie : un fil par demande, réponse en tant que DEC.
   - Clients : comptes inscrits et leurs demandes.
   - Réglages : mot de passe, export JSON, réinitialisation des données locales.
   NOUVEAU (v2) — UN SEUL MOT DE PASSE : si une session Supabase
   d'équipe (admin ou super_admin — la même que le CRM) est déjà
   ouverte, le pont admin-supabase.js ouvre le backoffice sans
   redemander de mot de passe. Les données du backoffice restent
   locales (localStorage) : seule l'AUTORISATION devient centrale
   (table profiles). Sans session Supabase, comportement historique
   conservé (compte admin local via le code d'activation).
   Dépend de assets/js/store.js (DEC_STORE) + admin-supabase.js.
   ============================================================ */
(function(){
'use strict';
function boot(){
  const S = window.DEC_STORE;
  if(!S) return;
  const start = async function(){
    /* UN SEUL MOT DE PASSE : sans session admin locale, le pont
       vérifie la session Supabase d'équipe et recharge la page
       connecté. Sinon il ne fait rien (connexion locale normale). */
    if(!S.currentUser() && typeof window.DEC_SB_BRIDGE === 'function'){
      try{ await window.DEC_SB_BRIDGE(); }catch(e){ /* silencieux */ }
    }
    const user = S.requireAuth('admin');
    if(!user) return;
    const L = function(){ return (window.DEC && DEC.LANG()==='en') ? 'en' : 'fr'; };
    const esc = S.esc;
    let currentView = 'home';
    let openThread  = null;
    let selectedReq = null;
    let selectedCli = null;
    let statusFilter = '';

    document.getElementById('hiName').textContent = 'Support DEC — '+user.name;

    /* ---------- Navigation ---------- */
    const views = document.querySelectorAll('.bo-view');
    const navs  = document.querySelectorAll('.bo-nav a[data-view]');
    function show(view){
      currentView = view;
      views.forEach(function(v){ v.hidden = (v.id !== 'view-'+view); });
      navs.forEach(function(a){ a.classList.toggle('on', a.dataset.view === view); });
      try{ history.replaceState(null,'','#'+view); }catch(e){}
      if(view === 'home') renderHome();
      if(view === 'demandes') renderTable();
      if(view === 'messagerie') renderThreads();
      if(view === 'clients') renderClients();
      if(view === 'avis') renderAvisView();
      window.scrollTo({top:0, behavior:'auto'});
    }
    navs.forEach(function(a){
      a.addEventListener('click', function(e){ e.preventDefault(); show(a.dataset.view); });
    });
    document.getElementById('btnLogout').addEventListener('click', function(e){
      e.preventDefault(); S.logout(); location.replace('connexion.html');
    });

    /* ---------- Briques ---------- */
    function badge(st){
      const s = S.STATUS[st] || {fr:st, en:st};
      const cls = { 'recue':'s-recue','visite':'s-visite','visite-faite':'s-visite-faite',
                    'devis-envoye':'s-devis','devis-accepte':'s-accepte','termine':'s-accepte',
                    'annulee':'s-annulee' }[st];
      return '<span class="bo-badge '+cls+'">'+esc(L()==='en'?s.en:s.fr)+'</span>';
    }
    function timeline(st){
      if(st === 'annulee') return '';
      const idx = S.STEPS.indexOf(st);
      return '<div class="bo-steps">' + S.STEPS.map(function(k, i){
        const s = S.STATUS[k];
        const state = i < idx ? 'done' : (i === idx ? 'now' : '');
        return '<div class="bo-step '+state+'"><span class="bo-dot">'+(i<idx?'✓':i+1)+'</span>'+
          '<div><b>'+esc(L()==='en'?s.en:s.fr)+'</b></div></div>';
      }).join('') + '</div>';
    }
    function toast(title, msg){
      if(window.DEC && DEC.toast) DEC.toast(title, msg);
    }

    /* ---------- Tableau de bord ---------- */
    function renderHome(){
      const st = S.stats();
      const t = L()==='en';
      document.getElementById('homeStats').innerHTML =
        '<div class="bo-stat"><b>'+st.requests+'</b><span>'+(t?'Total requests':'Demandes totales')+'</span><em></em></div>'+
        '<div class="bo-stat"><b>'+st.byStatus['recue']+'</b><span>'+(t?'Awaiting visit':'À traiter (reçues)')+'</span><em></em></div>'+
        '<div class="bo-stat"><b>'+st.visitsUpcoming.length+'</b><span>'+(t?'Upcoming visits':'Visites à venir')+'</span><em></em></div>'+
        '<div class="bo-stat"><b>'+st.quotesSent+'</b><span>'+(t?'Quotes sent':'Devis envoyés')+'</span><em></em></div>'+
        '<div class="bo-stat"><b>'+st.clients+'</b><span>'+(t?'Clients':'Clients')+'</span><em></em></div>';
      const hv = document.getElementById('homeVisits');
      if(!st.visitsUpcoming.length){
        hv.innerHTML = '<div class="bo-empty">'+(t?'No visit scheduled — pick up the new requests below.':'Aucune visite programmée — traitez les nouvelles demandes ci-dessous.')+'</div>';
      }else{
        hv.innerHTML = '<div class="bo-scroll"><table class="bo-table"><thead><tr>'+
          '<th>Réf.</th><th>'+(t?'Client':'Client')+'</th><th>'+(t?'Visit':'Visite')+'</th><th>'+(t?'Place':'Lieu')+'</th><th></th></tr></thead><tbody>'+
          st.visitsUpcoming.map(function(r){
            const u = S.userById(r.userId);
            return '<tr><td><b>'+esc(r.ref)+'</b></td><td>'+esc(u?u.name:'—')+'</td>'+
              '<td>'+S.fmtDate(r.visit.date)+' · '+esc(r.visit.time||'')+'</td>'+
              '<td>'+esc(r.visit.place||r.from)+'</td>'+
              '<td><button class="bo-btn primary" type="button" data-open-req="'+r.id+'">'+(t?'Open':'Traiter')+'</button></td></tr>';
          }).join('')+'</tbody></table></div>';
      }
      const hr = document.getElementById('homeRecent');
      const recent = S.listRequests().slice(0,6);
      hr.innerHTML = recent.length ? recent.map(function(r){
        const u = S.userById(r.userId);
        return '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid var(--line)">'+
          '<b style="font-family:var(--mono);font-size:12.5px">'+esc(r.ref)+'</b>'+
          '<span style="font-size:13.5px">'+esc(u?u.name:'—')+' · '+esc(r.from)+' → '+esc(r.to)+'</span>'+
          '<span style="margin-left:auto;display:flex;gap:8px;align-items:center">'+badge(r.status)+
          '<button class="bo-btn" type="button" data-open-req="'+r.id+'">…</button></span></div>';
      }).join('') : '<div class="bo-empty">'+(t?'No request yet.':'Aucune demande pour le moment.')+'</div>';
    }

    /* ---------- Demandes ---------- */
    const fSel = document.getElementById('fStatus');
    fSel.innerHTML = '<option value="">'+(L()==='en'?'All statuses':'Tous les statuts')+'</option>' +
      Object.keys(S.STATUS).map(function(k){
        return '<option value="'+k+'">'+esc(L()==='en'?S.STATUS[k].en:S.STATUS[k].fr)+'</option>';
      }).join('');
    fSel.addEventListener('change', function(){ statusFilter = fSel.value; renderTable(); });

    function renderTable(){
      const rows = S.listRequests().filter(function(r){ return !statusFilter || r.status === statusFilter; });
      const tb = document.querySelector('#reqTable tbody');
      const t = L()==='en';
      if(!rows.length){
        tb.innerHTML = '<tr><td colspan="7"><div class="bo-empty">'+(t?'Nothing for this filter.':'Rien pour ce filtre.')+'</div></td></tr>';
      }else{
        tb.innerHTML = rows.map(function(r){
          const u = S.userById(r.userId);
          return '<tr><td><b>'+esc(r.ref)+'</b></td>'+
            '<td>'+esc(u?u.name:'—')+'</td>'+
            '<td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(r.from)+' → '+esc(r.to)+'</td>'+
            '<td>'+esc(r.invVol||r.vol||'—')+(r.totalQty?' · '+r.totalQty+' art.':'')+'</td>'+
            '<td>'+(r.dateWanted?S.fmtDate(r.dateWanted):'—')+'</td>'+
            '<td>'+badge(r.status)+'</td>'+
            '<td><button class="bo-btn'+(selectedReq===r.id?' primary':'')+'" type="button" data-open-req="'+r.id+'">'+(t?'Detail':'Détail')+'</button></td></tr>';
        }).join('');
      }
      const nb = document.getElementById('newBadge');
      const fresh = S.stats().byStatus['recue'];
      nb.hidden = !fresh; nb.textContent = fresh;
      const ub = document.getElementById('unreadBadge');
      const unread = S.unreadCount('support');
      ub.hidden = !unread; ub.textContent = unread;
      if(selectedReq) renderDetail(selectedReq);
    }

    function renderDetail(id){
      const r = S.getRequest(id);
      const box = document.getElementById('reqDetail');
      if(!r){ box.hidden = true; return; }
      const u = S.userById(r.userId);
      const t = L()==='en';
      const svc = { standard:'Standard', complet:'Complet', premium:'Premium' };
      const inv = S.invText(r.inventory);
      let h = '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">'+
        '<h2 style="margin:0;font-family:var(--mono)">'+esc(r.ref)+'</h2>'+badge(r.status)+
        '<span style="margin-left:auto"></span>'+
        '<button class="bo-btn" type="button" data-goto-thread="'+r.id+'">'+(t?'Messaging':'Messagerie')+'</button></div>'+
        '<dl class="bo-kv" style="margin-top:14px">'+
        '<dt>'+(t?'Client':'Client')+'</dt><dd>'+esc(r.clientName||(u?u.name:'—'))+'</dd>'+
        '<dt>E-mail</dt><dd>'+esc(u?u.email:'—')+'</dd>'+
        '<dt>'+(t?'Phone':'Téléphone')+'</dt><dd>'+esc(r.phone||(u?u.phone:'—'))+'</dd>'+
        '<dt>'+(t?'Route':'Trajet')+'</dt><dd>'+esc(r.from)+' → '+esc(r.to)+
          (r.dist ? ' · '+esc(r.dist) : (r.km!=null?' (≈ '+r.km+' km)':''))+'</dd>'+
        '<dt>'+(t?'Volume':'Volume')+'</dt><dd>'+esc(r.invVol||r.vol||'—')+
          (r.totalQty ? ' · '+r.totalQty+(t?(r.totalQty>1?' items':' item'):(r.totalQty>1?' articles':' article')) : '')+'</dd>'+
        (inv ? '<dt>'+(t?'Inventory (per item)':'Inventaire (par article)')+'</dt><dd>'+esc(inv)+'</dd>' : '')+
        '<dt>'+(t?'Housing':'Logement')+'</dt><dd>'+esc(r.housingLabel||'—')+'</dd>'+
        '<dt>Service</dt><dd>'+esc(svc[r.service]||r.service)+(r.express?' · Express 24/48h':' · Flex')+'</dd>'+
        (r.options && r.options.length ? '<dt>Options</dt><dd>'+esc(r.options.join(', '))+'</dd>' : '')+
        (r.slot ? '<dt>'+(t?'Slot':'Créneau')+'</dt><dd>'+esc(r.slot)+'</dd>' : '')+
        (r.fromFloor||r.toFloor ? '<dt>'+(t?'Floors':'Étages')+'</dt><dd>'+esc((r.fromFloor||'—')+' → '+(r.toFloor||'—'))+'</dd>' : '')+
        (r.lift ? '<dt>'+(t?'Lift':'Ascenseur')+'</dt><dd>'+esc(r.lift)+'</dd>' : '')+
        (r.dateWanted ? '<dt>'+(t?'Wanted date':'Date souhaitée')+'</dt><dd>'+S.fmtDate(r.dateWanted)+'</dd>' : '')+
        (r.notes ? '<dt>'+(t?'Notes':'Précisions')+'</dt><dd>'+esc(r.notes)+'</dd>' : '')+
        '<dt>'+(t?'Received':'Reçue le')+'</dt><dd>'+S.fmtDateTime(r.createdAt)+'</dd>'+
        (r.estimatorRef ? '<dt>'+(t?'Estimator ref.':'Réf. estimateur')+'</dt><dd>'+esc(r.estimatorRef)+'</dd>' : '')+
        '</dl>' + timeline(r.status);

      /* --- Actions selon le statut --- */
      if(r.status === 'recue'){
        h += '<div class="bo-mini-form" id="visitForm">'+
          '<b>'+(t?'Schedule the technical visit':'Programmer la visite technique')+'</b>'+
          '<div class="f-grid2">'+
          '<div class="f-field"><label for="vDate">'+(t?'Date':'Date')+' *</label><input id="vDate" type="date" min="'+new Date().toISOString().slice(0,10)+'"></div>'+
          '<div class="f-field"><label for="vTime">'+(t?'Time':'Heure')+' *</label>'+
          '<select id="vTime"><option>07h00</option><option>08h00</option><option>09h00</option><option>10h00</option><option>11h00</option>'+
          '<option>14h00</option><option>15h00</option><option>16h00</option><option>17h00</option><option>18h00</option></select></div></div>'+
          '<div class="f-field"><label for="vPlace">'+(t?'Visit place':'Lieu de la visite')+'</label><input id="vPlace" value="'+esc(r.from)+'"></div>'+
          '<div class="f-field"><label for="vNote">'+(t?'Note for the client':'Note pour le client')+'</label><input id="vNote" placeholder="'+(t?'Ex. Ask for the caretaker':'Ex. Demander le gardien')+'"></div>'+
          '<div class="bo-actions"><button class="bo-btn primary" type="button" data-act="visit">'+(t?'Schedule + notify in messaging':'Programmer + notifier en messagerie')+'</button></div>'+
          '</div>';
      }
      if(r.visit){
        h += '<div style="background:var(--gold-soft);border:1.5px dashed var(--gold);border-radius:12px;padding:14px 16px;margin-top:14px;font-size:14px">'+
          '<b>'+(t?'Technical visit':'Visite technique')+'</b> — '+S.fmtDate(r.visit.date)+' · '+esc(r.visit.time||'')+
          (r.visit.place ? ' · '+esc(r.visit.place) : '')+
          (r.visit.note ? '<br><span style="font-size:13px">'+esc(r.visit.note)+'</span>' : '')+'</div>';
      }
      if(r.status === 'visite'){
        h += '<div class="bo-actions" style="margin-top:14px">'+
          '<button class="bo-btn primary" type="button" data-act="visit-done">'+(t?'Mark visit completed':'Marquer la visite effectuée')+'</button>'+
          '<button class="bo-btn" type="button" data-act="mail-visit">'+(t?'Open visit email':'Ouvrir l\'e-mail de convocation')+'</button></div>';
      }
      if(r.status === 'visite-faite'){
        h += '<div class="bo-mini-form" id="quoteForm2">'+
          '<b>'+(t?'Send the firm quote (messaging + email)':'Envoyer le devis ferme (messagerie + e-mail)')+'</b>'+
          '<div class="f-grid2">'+
          '<div class="f-field"><label for="qAmt">'+(t?'Amount FCFA *':'Montant FCFA *')+'</label><input id="qAmt" type="number" inputmode="numeric" min="0" step="500" placeholder="Ex. 85000"></div>'+
          '<div class="f-field"><label for="qVal">'+(t?'Validity (days)':'Validité (jours)')+'</label><input id="qVal" type="number" min="1" max="90" value="15"></div></div>'+
          '<div class="f-field"><label for="qDetail">'+(t?'Detail (trucks, crew, options…)':'Détail (camions, équipe, options…)')+'</label>'+
          '<textarea id="qDetail" style="min-height:70px" placeholder="Ex. 1 camion 20 m³ + 3 déménageurs, emballage inclus…"></textarea></div>'+
          '<div class="bo-actions"><button class="bo-btn gold" type="button" data-act="quote-send">'+(t?'Send quote + open email':'Envoyer le devis + ouvrir l\'e-mail')+'</button></div>'+
          '</div>';
      }
      if(r.quote){
        const q = r.quote;
        h += '<div class="bo-quote-box"><div style="font-family:var(--mono);font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:#137A41">'+
          (t?'Quote sent on':'Devis envoyé le ')+S.fmtDateTime(q.sentAt)+'</div>'+
          '<div class="q-amt">'+S.money(q.amount)+' <small>FCFA</small></div>'+
          '<div class="q-meta">'+(t?'Validity':'Validité')+' : '+q.validity+' '+(t?(q.validity>1?'days':'day'):(q.validity>1?'jours':'jour'))+
          (q.detail ? ' · '+esc(q.detail) : '')+'</div>'+
          '<div class="bo-actions" style="margin-top:10px">'+
          '<button class="bo-btn" type="button" data-act="mail-quote">'+(t?'Open quote email again':'Rouvrir l\'e-mail du devis')+'</button></div></div>';
      }
      if(r.status === 'devis-envoye'){
        h += '<div class="bo-ok" style="margin-top:14px">'+(t?'Waiting for the client to accept — in their client area (or by email reply).':'En attente de l\'acceptation du client — dans son espace client (ou par réponse à l\'e-mail).')+'</div>';
      }
      if(r.status === 'devis-accepte'){
        h += '<div class="bo-ok" style="margin-top:14px"><b>'+(t?'Quote accepted!':'Devis accepté !')+'</b> '+
          (t?'Call the client to confirm the slot and the 30% booking payment.':'Appelez le client pour confirmer le créneau et l\'acompte de 30 %.')+
          '<br>'+(u ? esc(u.phone||u.email||'') : '')+'</div>';
        /* Le déménagement est réalisé ? Passer la demande à « terminé » :
           le client est notifié et son espace lui proposera de laisser un avis. */
        h += '<div class="bo-actions" style="margin-top:14px">'+
          '<button class="bo-btn primary" type="button" data-act="mark-done">'+
          (t?'Mark the move as completed':'Marquer le déménagement terminé')+'</button></div>'+
          '<p style="font-size:12.5px;color:var(--ink-soft);margin-top:6px">'+
          (t?'Click once the move is done: the client is notified and invited to leave a public review.':'À cliquer une fois le déménagement réalisé : le client est notifié et invité à laisser un avis public.')+'</p>';
      }
      if(r.status === 'termine'){
        h += '<div class="bo-ok" style="margin-top:14px"><b>'+(t?'Move completed':'Déménagement terminé')+'</b> — '+
          (t?'The client was invited to leave a review from their space (shown on the Realisations page).':'Le client a été invité à laisser un avis depuis son espace (affiché sur la page Réalisations).')+'</div>';
        if(r.avisStatut === 'donne'){
          h += '<div class="bo-ok" style="margin-top:10px">'+(t?'Review received via the client space.':'Avis transmis depuis l\'espace client.')+(r.avisData && r.avisData.via === 'whatsapp' ? ' '+(t?'(sent via WhatsApp — publish it manually if needed)':'(envoyé via WhatsApp — à publier manuellement le cas échéant)') : '')+'</div>';
        } else if(r.avisStatut === 'refuse'){
          h += '<div style="font-size:13px;color:var(--ink-soft);margin-top:8px">'+(t?'The client declined to leave a review.':'Le client a décliné la proposition d\'avis.')+'</div>';
        }
      }
      if(r.status === 'annulee'){
        h += '<div class="bo-ko" style="margin-top:14px">'+(t?'This request is cancelled.':'Cette demande est annulée.')+'</div>';
      }
      if(['recue','visite','visite-faite'].indexOf(r.status) >= 0){
        h += '<div class="bo-actions" style="margin-top:18px;border-top:1px solid var(--line);padding-top:14px">'+
          '<button class="bo-btn ghost" type="button" data-act="cancel">'+(t?'Cancel request':'Annuler la demande')+'</button></div>';
      }
      box.innerHTML = h;
      box.hidden = false;
    }

    /* ---------- Messagerie (support) ---------- */
    function renderThreads(){
      const list = S.threads('support');
      const box = document.getElementById('threadList');
      const ub = document.getElementById('unreadBadge');
      const unread = S.unreadCount('support');
      ub.hidden = !unread; ub.textContent = unread;
      if(!list.length){
        box.innerHTML = '<div class="bo-empty">'+(L()==='en'?'No thread yet.':'Aucune discussion pour le moment.')+'</div>';
        document.getElementById('threadBox').innerHTML = '';
        return;
      }
      box.innerHTML = list.map(function(t){
        const u = t.client;
        return '<button type="button" class="bo-thread-row'+(openThread===t.request.id?' on':'')+'" data-thread="'+t.request.id+'">'+
          '<span class="tr-ref">'+esc(t.request.ref)+'</span>'+
          '<span class="tr-last">'+esc(u?u.name:'—')+' · '+(t.last?esc(t.last.text).slice(0,55):'—')+'</span>'+
          (t.unread?'<span class="tr-unread">'+t.unread+'</span>':'')+'</button>';
      }).join('');
      if(openThread) renderThread(openThread);
    }
    function renderThread(id){
      const r = S.getRequest(id);
      if(!r) return;
      S.markThreadRead(id, 'support');
      const u = S.userById(r.userId);
      const msgs = S.listMessages(id);
      document.getElementById('threadBox').innerHTML =
        '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">'+
        '<b style="font-family:var(--mono)">'+esc(r.ref)+'</b>'+badge(r.status)+
        '<span style="font-size:13px;color:var(--ink-soft)">'+esc(u?u.name:'—')+' · '+esc(r.from)+' → '+esc(r.to)+'</span>'+
        '<button class="bo-btn" type="button" style="margin-left:auto" data-open-req="'+r.id+'">'+(L()==='en'?'Open request':'Ouvrir la demande')+'</button></div>'+
        '<div class="bo-thread" id="threadMsgs">'+msgs.map(function(m){
          const who = m.from==='support' ? 'support' : 'client';
          return '<div class="msg '+who+'">'+esc(m.text)+'<time>'+S.fmtDateTime(m.at)+'</time></div>';
        }).join('')+'</div>'+
        '<div class="msg-input"><textarea id="msgText" placeholder="'+(L()==='en'?'Reply as DEC Support…':'Répondre en tant que DEC Support…')+'" aria-label="Message"></textarea>'+
        '<button class="btn btn-solid" type="button" id="msgSend">'+(L()==='en'?'Send':'Envoyer')+'</button></div>';
      const sc = document.getElementById('threadMsgs');
      sc.scrollTop = sc.scrollHeight;
      document.getElementById('msgSend').addEventListener('click', function(){
        const ta = document.getElementById('msgText');
        if(!ta.value.trim()) return;
        S.sendMessage(id, 'support', ta.value);
        renderThread(id); renderThreads();
      });
    }
    document.getElementById('threadList').addEventListener('click', function(e){
      const btn = e.target.closest('[data-thread]');
      if(!btn) return;
      openThread = btn.dataset.thread;
      renderThreads();
    });

    /* ---------- Clients ---------- */
    function renderClients(){
      const tb = document.querySelector('#clientTable tbody');
      const list = S.users().filter(function(u){ return u.role === 'client'; });
      const t = L()==='en';
      if(!list.length){
        tb.innerHTML = '<tr><td colspan="6"><div class="bo-empty">'+(t?'No client yet.':'Aucun client inscrit pour le moment.')+'</div></td></tr>';
        return;
      }
      tb.innerHTML = list.map(function(u){
        const n = S.listRequests({userId:u.id}).length;
        return '<tr><td><b>'+esc(u.name)+'</b></td><td>'+esc(u.email)+'</td><td>'+esc(u.phone||'—')+'</td>'+
          '<td>'+S.fmtDate(u.createdAt)+'</td><td>'+n+'</td>'+
          '<td><button class="bo-btn" type="button" data-open-cli="'+u.id+'">'+(t?'View':'Voir')+'</button></td></tr>';
      }).join('');
    }
    function renderClientDetail(id){
      const u = S.userById(id);
      const box = document.getElementById('clientDetail');
      if(!u){ box.hidden = true; return; }
      const reqs = S.listRequests({userId:id});
      box.innerHTML = '<h2>'+esc(u.name)+'</h2><p class="bo-sub">'+esc(u.email)+' · '+esc(u.phone||'—')+' · '+
        (L()==='en'?'registered on ':'inscrit le ')+S.fmtDate(u.createdAt)+'</p>'+
        (reqs.length ? reqs.map(function(r){
          return '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid var(--line)">'+
            '<b style="font-family:var(--mono);font-size:12.5px">'+esc(r.ref)+'</b>'+
            '<span style="font-size:13.5px">'+esc(r.from)+' → '+esc(r.to)+'</span>'+
            '<span style="margin-left:auto;display:flex;gap:8px;align-items:center">'+badge(r.status)+
            '<button class="bo-btn primary" type="button" data-open-req="'+r.id+'">'+(L()==='en'?'Process':'Traiter')+'</button></span></div>';
        }).join('') : '<div class="bo-empty">'+(L()==='en'?'No request from this client yet.':'Ce client n\'a pas encore de demande.')+'</div>');
      box.hidden = false;
    }

    /* ---------- Avis publics (API backend Vercel) ----------
       Lecture publique (GET api/avis) : fonctionne dès que le
       backend répond. Modération (retirer un avis) et export CSV :
       session admin API requise (POST api/admin/login) — le
       compte peut être différent de la session admin locale.
       Tout avis retiré est ARCHIVÉ côté API (origine 'moderation')
       puis reste dans l'export CSV : rien n'est perdu.            */
    let pendingAvisDelete = null;
    function renderAvisView(){
      const t = L()==='en';
      const loginBox = document.getElementById('avisApiLogin');
      const panel    = document.getElementById('avisApiPanel');
      const list     = document.getElementById('avisApiList');
      list.innerHTML = '<div class="bo-empty">'+(t?'Connecting to the DEC API…':'Connexion à l\'API DEC…')+'</div>';
      fetch('api/avis?limit=50')
        .then(function(r){ return r.ok ? r.json() : null; })
        .then(function(j){
          if(!j || !j.success) throw new Error('no-api');
          panel.hidden = false;
          renderAvisList(j.items || []);
        })
        .catch(function(){
          panel.hidden = true;
          loginBox.hidden = true;
          list.innerHTML = '<div class="bo-empty">'+(t
            ? 'DEC API unreachable — reviews are shown from the static reserve until the Vercel backend is deployed (see its README) and this page is served from the same domain.'
            : 'API DEC injoignable — les avis s\'affichent depuis la réserve statique tant que le backend Vercel n\'est pas déployé (voir son README) et que cette page n\'est pas servie depuis le même domaine.')+'</div>';
        });
    }
    function renderAvisList(items){
      const t = L()==='en';
      const list = document.getElementById('avisApiList');
      if(!items.length){
        list.innerHTML = '<div class="bo-empty">'+(t?'No review yet — they appear here as soon as clients submit them.':'Aucun avis pour le moment — ils apparaîtront ici dès que des clients en laisseront.')+'</div>';
        return;
      }
      list.innerHTML = items.map(function(a){
        const stars = a.note
          ? '<span style="color:var(--gold);letter-spacing:2px;font-size:15px" aria-label="'+a.note+'/5">'+'★'.repeat(a.note)+'</span>'
          : '<span style="color:var(--ink-soft);font-size:12.5px">'+(t?'no rating':'sans note')+'</span>';
        return '<div style="display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--line)">'+
          '<div style="flex:1"><b>'+esc(a.nom||'')+'</b> '+stars+
          '<span style="color:var(--ink-soft);font-size:12.5px"> · '+esc(a.date_label||'')+(a.place?' · '+esc(a.place):'')+'</span>'+
          '<div style="font-size:14px;margin-top:4px">'+esc(a.texte||'')+'</div></div>'+
          '<button class="bo-btn danger" type="button" data-avis-del="'+a.id+'">'+(t?'Remove':'Retirer')+'</button></div>';
      }).join('');
    }
    function avisLogin(email, pass, then){
      const t = L()==='en';
      const err = document.getElementById('avLoginErr');
      err.hidden = true;
      fetch('api/admin/login', {
        method:'POST',
        headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify({ email:email, password:pass })
      }).then(function(r){ return r.json().then(function(j){ return { ok:r.ok, j:j }; }); })
        .then(function(res){
          if(res.ok && res.j && res.j.success){
            document.getElementById('avisApiLogin').hidden = true;
            toast(t?'Connected':'Connecté', t?'You can moderate public reviews.':'Vous pouvez modérer les avis publics.');
            then();
          } else {
            err.textContent = (res.j && res.j.error) || (t?'Login failed.':'Connexion impossible.');
            err.hidden = false;
          }
        })
        .catch(function(){
          err.textContent = t?'API unreachable.':'API injoignable.';
          err.hidden = false;
        });
    }
    function avisRemove(id, btn){
      const t = L()==='en';
      btn.disabled = true;
      fetch('api/avis/'+id, { method:'DELETE' })
        .then(function(r){ return r.json().then(function(j){ return { ok:r.ok, j:j }; }); })
        .then(function(res){
          if(res.ok && res.j && res.j.success){
            toast(t?'Review archived':'Avis archivé', t?'The review was moved to the CSV archive.':'L\'avis a été déplacé dans l\'archive CSV.');
            const row = btn.closest('div[style]');
            if(row && row.parentElement) row.remove();
            return;
          }
          if(res.ok === false && (res.j.status === 401 || res.j.error)){
            /* 401 : session API requise → afficher le formulaire de connexion */
            pendingAvisDelete = id;
            document.getElementById('avisApiLogin').hidden = false;
            document.getElementById('avEmail').focus();
          }
          btn.disabled = false;
        })
        .catch(function(){ btn.disabled = false; });
    }
    function avisExport(link){
      const t = L()==='en';
      fetch('api/avis/export')
        .then(function(r){
          const type = r.headers.get('content-type') || '';
          if(!r.ok || type.indexOf('text/csv') < 0){
            /* Non authentifié (401 JSON) → demander la connexion API */
            document.getElementById('avisApiLogin').hidden = false;
            document.getElementById('avEmail').focus();
            return null;
          }
          return r.blob().then(function(b){
            const a = document.createElement('a');
            a.href = URL.createObjectURL(b);
            a.download = 'avis-dec.csv';
            document.body.appendChild(a); a.click(); a.remove();
          });
        })
        .catch(function(){});
    }
    document.getElementById('avLoginBtn').addEventListener('click', function(){
      const email = document.getElementById('avEmail').value.trim();
      const pass  = document.getElementById('avPass').value;
      if(!email || !pass) return;
      avisLogin(email, pass, function(){
        const id = pendingAvisDelete; pendingAvisDelete = null;
        if(id){
          const btn = document.querySelector('[data-avis-del="'+id+'"]');
          if(btn) avisRemove(id, btn);
          else renderAvisView();
        } else {
          renderAvisView();
        }
      });
    });
    document.getElementById('avRefresh').addEventListener('click', function(){ renderAvisView(); });
    document.getElementById('avExport').addEventListener('click', function(e){
      e.preventDefault(); avisExport(e.currentTarget);
    });

    /* ---------- Actions (délégation globale) ---------- */
    document.querySelector('.bo-main').addEventListener('click', async function(e){
      const avisDel = e.target.closest('[data-avis-del]');
      if(avisDel){ avisRemove(avisDel.dataset.avisDel, avisDel); return; }
      const openReq = e.target.closest('[data-open-req]');
      if(openReq){
        selectedReq = openReq.dataset.openReq;
        show('demandes');
        renderDetail(selectedReq);
        document.getElementById('reqDetail').scrollIntoView({behavior:'smooth', block:'start'});
        return;
      }
      const openCli = e.target.closest('[data-open-cli]');
      if(openCli){ renderClientDetail(openCli.dataset.openCli); return; }
      const gotoThread = e.target.closest('[data-goto-thread]');
      if(gotoThread){ openThread = gotoThread.dataset.gotoThread; show('messagerie'); renderThreads(); return; }

      const act = e.target.closest('[data-act]');
      if(!act || !selectedReq) return;
      const kind = act.dataset.act;

      if(kind === 'visit'){
        const date = document.getElementById('vDate').value;
        const time = document.getElementById('vTime').value;
        const place = document.getElementById('vPlace').value.trim();
        if(!date){ document.getElementById('vDate').focus(); return; }
        S.scheduleVisit(selectedReq, { date:date, time:time, place:place, note:document.getElementById('vNote').value });
        toast(L()==='en'?'Visit scheduled!':'Visite programmée !',
          L()==='en'?'The client is notified in messaging. Open the visit email too.':'Le client est notifié en messagerie. Ouvrez aussi l\'e-mail de convocation.');
        renderTable(); renderDetail(selectedReq); renderHome();
        return;
      }
      if(kind === 'visit-done'){
        S.markVisitDone(selectedReq);
        toast(L()==='en'?'Visit completed':'Visite effectuée',
          L()==='en'?'You can now send the firm quote.':'Vous pouvez maintenant envoyer le devis ferme.');
        renderTable(); renderDetail(selectedReq); renderHome();
        return;
      }
      if(kind === 'mark-done'){
        /* Dernière étape : le déménagement est réalisé. Le client
           reçoit un message et son espace lui propose de laisser un avis. */
        S.confirmDialog({
          tone: 'primary',
          title: L()==='en' ? 'Mark this move as completed?' : 'Marquer ce déménagement comme terminé ?',
          message: L()==='en'
            ? 'The client receives a completion message and their client space will invite them to leave a public review.'
            : 'Le client reçoit un message de fin et son espace client lui proposera de laisser un avis public.',
          okLabel:     L()==='en' ? 'Yes, completed' : 'Oui, terminé',
          cancelLabel: L()==='en' ? 'Not yet'       : 'Pas encore'
        }).then(function(okay){
          if(!okay) return;
          S.setStatus(selectedReq, 'termine',
            L()==='en'
              ? 'The move is completed. Thank you for your trust — you can now leave a review of DEC from this conversation.'
              : 'Le déménagement est terminé. Merci pour votre confiance — vous pouvez maintenant laisser un avis sur DEC depuis cette conversation.');
          toast(L()==='en'?'Move completed':'Déménagement terminé',
            L()==='en'?'The client is invited to leave a review.':'Le client est invité à laisser un avis.');
          renderTable(); renderDetail(selectedReq); renderHome();
        });
        return;
      }
      if(kind === 'mail-visit'){
        location.href = S.mailtoVisit(selectedReq);
        return;
      }
      if(kind === 'quote-send'){
        const amt = document.getElementById('qAmt').value;
        const amount = Number(amt);
        if(!amount || amount <= 0){ document.getElementById('qAmt').focus(); return; }
        const validity = Number(document.getElementById('qVal').value)||15;
        const detail = document.getElementById('qDetail').value;
        S.sendQuote(selectedReq, { amount:amount, validity:validity, detail:detail });
        /* E-mail simultané (démo : e-mail pré-rempli côté support) */
        const mailto = S.mailtoQuote(selectedReq);
        toast(L()==='en'?'Quote sent!':'Devis envoyé !',
          L()==='en'?'Delivered to the client\'s messaging. Your email app opens — press Send.':'Remis dans la messagerie du client. Votre application e-mail s\'ouvre — appuyez sur Envoyer.');
        renderTable(); renderDetail(selectedReq); renderHome();
        if(mailto) setTimeout(function(){ location.href = mailto; }, 350);
        return;
      }
      if(kind === 'mail-quote'){
        location.href = S.mailtoQuote(selectedReq);
        return;
      }
      if(kind === 'cancel'){
        /* Demande de confirmation par modale — plus de confirm() natif */
        S.confirmDialog({
          tone: 'danger',
          title: L()==='en' ? 'Cancel this request?' : 'Annuler cette demande ?',
          message: L()==='en'
            ? 'The request will be marked as cancelled and the client is notified in their messaging.'
            : 'La demande sera marquée comme annulée et le client sera notifié dans sa messagerie.',
          okLabel:     L()==='en' ? 'Yes, cancel' : 'Oui, annuler',
          cancelLabel: L()==='en' ? 'Back' : 'Retour'
        }).then(function(okay){
          if(!okay) return;
          S.cancelRequest(selectedReq, 'admin');
          renderTable(); renderDetail(selectedReq); renderHome();
        });
        return;
      }
    });

    /* ---------- Réglages ---------- */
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
    document.getElementById('btnExport').addEventListener('click', function(){
      const blob = new Blob([S.exportJson()], {type:'application/json'});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'dec-donnees-'+new Date().toISOString().slice(0,10)+'.json';
      document.body.appendChild(a); a.click(); a.remove();
      const ok = document.getElementById('rgOk');
      ok.textContent = L()==='en'?'Backup downloaded.':'Sauvegarde téléchargée.';
      ok.hidden = false;
      setTimeout(function(){ ok.hidden = true; }, 2500);
    });
    document.getElementById('btnPurge').addEventListener('click', function(){
      S.confirmDialog({
        tone: 'danger',
        title: L()==='en' ? 'Permanently delete ALL local data?' : 'Effacer définitivement les données locales ?',
        message: L()==='en'
          ? 'All data in THIS browser will be permanently deleted: accounts, requests, messages and your session. The admin back-office will need to be reactivated with the activation code. This cannot be undone.'
          : 'Toutes les données de CE navigateur seront définitivement supprimées : comptes, demandes, messages et votre session. Le backoffice devra être réactivé avec le code d’activation. Action irréversible.',
        okLabel:     L()==='en' ? 'Yes, delete everything' : 'Oui, tout effacer',
        cancelLabel: L()==='en' ? 'Back' : 'Retour'
      }).then(function(okay){
        if(!okay) return;
        S.purgeAll().then(function(){ location.replace('connexion.html#activation'); });
      });
    });

    /* ---------- Synchronisation entre onglets ---------- */
    S.on(function(ev){
      if(ev.type === 'external'){
        if(currentView === 'home') renderHome();
        if(currentView === 'demandes') renderTable();
        if(currentView === 'messagerie') renderThreads();
        if(currentView === 'clients') renderClients();
      }
    });

    /* Vue initiale */
    const h = location.hash.replace('#','');
    show(['demandes','messagerie','clients','avis','reglages'].indexOf(h) >= 0 ? h : 'home');
  };

  if(S.ready()) start();
  else S.on(function(ev){ if(ev.type === 'ready') start(); });
}
if(document.readyState === 'loading'){ document.addEventListener('DOMContentLoaded', boot); } else boot();
})();
