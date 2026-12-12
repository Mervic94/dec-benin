/* ============================================================
   DEC — connexion.js v3 (production)
   Page connexion.html : trois onglets.
     · Se connecter / Créer un compte (clients).
     · Activer — visible UNIQUEMENT tant qu'aucun admin n'existe
       sur cet appareil : première configuration du backoffice
       (code d'activation + e-mail + mot de passe fort 12+).
   - Redirige vers l'espace client ou l'admin selon le rôle.
   - Gère ?redirect=page.html et #inscription.
   - Prévient si un brouillon d'estimation (estimateur) attend.
   Dépend de assets/js/store.js (DEC_STORE).
   ============================================================ */
(function(){
'use strict';
function boot(){
  const S = window.DEC_STORE;
  if(!S) return;

  const start = function(){
    const already = S.currentUser();
    if(already){
      location.replace(already.role==='admin' ? 'admin.html' : 'espace-client.html');
      return;
    }

    /* Brouillon venu de l'estimateur ? */
    let draft = null;
    try{ draft = JSON.parse(sessionStorage.getItem('dec-draft')||'null'); }catch(e){}
    if(draft) document.getElementById('draftNote').hidden = false;

    const params = new URLSearchParams(location.search);
    const redirect = (params.get('redirect')||'').replace(/^\/+/,'');
    const safeRedirect = /^[a-z0-9-]+\.html/.test(redirect) ? redirect : null;

    const tabLogin   = document.getElementById('tabLogin');
    const tabSignup  = document.getElementById('tabSignup');
    const tabSetup   = document.getElementById('tabSetup');
    const panelLogin = document.getElementById('panelLogin');
    const panelSignup= document.getElementById('panelSignup');
    const panelSetup = document.getElementById('panelSetup');
    const errBox     = document.getElementById('authErr');
    const tabsWrap   = document.querySelector('.auth-tabs');

    /* Onglet « Activer » affiché tant que le backoffice n'existe
       pas sur cet appareil (base vide de tout compte admin). */
    const needSetup = !!S.needsSetup && S.needsSetup();
    if(needSetup && tabSetup){
      tabSetup.hidden = false;
      if(tabsWrap) tabsWrap.classList.add('has-3');
    }

    function showErr(msg){ errBox.textContent = msg; errBox.hidden = false; }
    function clearErr(){ errBox.hidden = true; }
    function show(which){
      tabLogin.classList.toggle('on',  which==='login');
      tabSignup.classList.toggle('on', which==='signup');
      if(tabSetup) tabSetup.classList.toggle('on', which==='setup');
      panelLogin.hidden  = which!=='login';
      panelSignup.hidden = which!=='signup';
      if(panelSetup) panelSetup.hidden = which!=='setup';
      clearErr();
    }
    tabLogin.addEventListener('click', function(){ show('login'); });
    tabSignup.addEventListener('click', function(){ show('signup'); });
    if(tabSetup) tabSetup.addEventListener('click', function(){ show('setup'); });
    document.getElementById('goSignup').addEventListener('click', function(){ show('signup'); });
    document.getElementById('goLogin').addEventListener('click', function(){ show('login'); });
    const goLFS = document.getElementById('goLoginFromSetup');
    if(goLFS) goLFS.addEventListener('click', function(){ show('login'); });
    if(location.hash === '#inscription') show('signup');
    if(location.hash === '#activation' && needSetup) show('setup');
    /* Base encore vide : on met l'activation en avant, sans masquer
       la connexion (les clients s'inscrivent normalement). */
    if(needSetup && !location.hash) show('login');

    function go(u){
      let dest = safeRedirect || (u.role==='admin' ? 'admin.html' : 'espace-client.html');
      /* Un récapitulatif de l'estimateur attend ? On atterrit
         directement sur « Nouvelle demande » dans l'espace client. */
      if(u.role === 'client' && !safeRedirect){
        let pending = false;
        try{ pending = !!(localStorage.getItem('dec-recap') || sessionStorage.getItem('dec-draft')); }catch(e){}
        if(pending) dest = 'espace-client.html#nouvelle';
      }
      location.replace(dest);
    }

    document.querySelectorAll('[data-toggle-pass]').forEach(function(b){
      b.addEventListener('click', function(){
        const input = document.getElementById(b.dataset.togglePass);
        if(!input) return;
        const visible = input.type === 'password';
        input.type = visible ? 'text' : 'password';
        b.textContent = visible ? 'Masquer' : 'Voir';
      });
    });

    document.getElementById('formLogin').addEventListener('submit', async function(e){
      e.preventDefault(); clearErr();
      const r = await S.login(document.getElementById('logEmail').value, document.getElementById('logPass').value);
      if(!r.ok) return showErr(r.error);
      go(r.user);
    });

    document.getElementById('formSignup').addEventListener('submit', async function(e){
      e.preventDefault(); clearErr();
      const name = document.getElementById('upName'), phone = document.getElementById('upPhone'),
            email = document.getElementById('upEmail'), pass = document.getElementById('upPass'),
            consent = document.getElementById('upConsent');
      const okName  = name.value.trim().length >= 2;
      const okPhone = phone.value.replace(/\D/g,'').length >= 8;
      const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
      const okPass  = pass.value.length >= 6;
      document.getElementById('wUpName').classList.toggle('bad', !okName);
      document.getElementById('wUpPhone').classList.toggle('bad', !okPhone);
      document.getElementById('wUpEmail').classList.toggle('bad', !okEmail);
      document.getElementById('wUpPass').classList.toggle('bad', !okPass);
      document.getElementById('wUpConsent').classList.toggle('bad', !consent.checked);
      if(!okName){ name.focus(); return; }
      if(!okPhone){ phone.focus(); return; }
      if(!okEmail){ email.focus(); return; }
      if(!okPass){ pass.focus(); return; }
      if(!consent.checked){ consent.focus(); return; }
      const r = await S.register({ name:name.value, phone:phone.value, email:email.value, pass:pass.value });
      if(!r.ok) return showErr(r.error);
      go(r.user);
    });

    /* ===== Première configuration du backoffice (production) ===== */
    const formSetup = document.getElementById('formSetup');
    if(formSetup){
      formSetup.addEventListener('submit', async function(e){
        e.preventDefault(); clearErr();
        const code = document.getElementById('suCode'),
              email = document.getElementById('suEmail'),
              pass  = document.getElementById('suPass');
        const okCode = code.value.trim().length >= 4;
        const okEmail= /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
        const okPass = pass.value.length >= 12;
        document.getElementById('wSuCode').classList.toggle('bad', !okCode);
        document.getElementById('wSuEmail').classList.toggle('bad', !okEmail);
        document.getElementById('wSuPass').classList.toggle('bad', !okPass);
        if(!okCode){ code.focus(); return; }
        if(!okEmail){ email.focus(); return; }
        if(!okPass){ pass.focus(); return; }
        const r = await S.setupAdmin(code.value, email.value, pass.value);
        if(!r.ok) return showErr(r.error);
        /* Activé : session créée → backoffice admin. */
        location.replace('admin.html');
      });
    }
  };

  if(S.ready()) start();
  else S.on(function(ev){ if(ev.type === 'ready') start(); });
}
if(document.readyState === 'loading'){ document.addEventListener('DOMContentLoaded', boot); } else boot();
})();
