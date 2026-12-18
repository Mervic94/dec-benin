/* ============================================================
   DEC — admin-supabase.js v1 (pont Supabase → backoffice)
   ------------------------------------------------------------
   UN SEUL MOT DE PASSE : la session Supabase de l'équipe (celle
   du CRM crm.html) ouvre aussi le backoffice admin.html.
     · Rôles admis ici : admin et super_admin
       (le staff travaille dans le CRM, pas dans ce backoffice).
     · Les DONNÉES du backoffice restent locales (localStorage,
       propres à cet appareil) : seule l'AUTORISATION devient
       centrale (table profiles, rôle vérifié côté Supabase).
     · Sans session Supabase : comportement historique conservé
       (compte admin local créé via le code d'activation).
   Chargé avant admin.js, qui appelle window.DEC_SB_BRIDGE()
   uniquement s'il n'existe aucune session admin locale.
   Dépend de : assets/js/supabase-config.js + supabase-js + store.js.
   ============================================================ */
(function(){
'use strict';

window.DEC_SB_BRIDGE = async function(){
  const SB = window.DEC_SUPABASE;
  if(!SB || !window.supabase) return;
  const sb = window.supabase.createClient(SB.url, SB.anonKey);

  /* 1. Une session Supabase est-elle ouverte sur cet appareil ? */
  let sess = null;
  try{
    const res = await sb.auth.getSession();
    sess = res && res.data && res.data.session;
  }catch(e){ return; }
  if(!sess || !sess.user) return;

  /* 2. Le compte fait-il partie de l'équipe DEC (admin / super_admin) ? */
  let prof = null;
  try{
    const res = await sb.from('profiles')
      .select('id, role, full_name, phone')
      .eq('id', sess.user.id)
      .single();
    prof = res && res.data;
  }catch(e){ prof = null; }
  if(!prof || (prof.role !== 'admin' && prof.role !== 'super_admin')) return;

  /* 3. Crée (une seule fois) l'entrée admin locale correspondante
        et ouvre la session locale — même identité, mêmes données. */
  const DB_KEY = 'dec-db-v1';
  const SES_KEY = 'dec-session-v1';
  let db = null;
  try{ db = JSON.parse(localStorage.getItem(DB_KEY) || 'null'); }catch(e){ db = null; }
  if(!db || !Array.isArray(db.users)){
    db = { users:[], requests:[], messages:[], seq:{ req:0, msg:0 }, seededAt: new Date().toISOString() };
  }
  const localId = 'sb-' + sess.user.id;
  let u = db.users.filter(function(x){ return x.id === localId; })[0];
  if(!u){
    u = { id: localId, role: 'admin',
          name: prof.full_name || 'DEC Support',
          email: sess.user.email || '',
          phone: prof.phone || '',
          salt: 'sb', passHash: 'sb',
          createdAt: new Date().toISOString() };
    db.users.push(u);
  }else{
    u.name  = prof.full_name || u.name;
    u.email = sess.user.email || u.email;
    if(prof.phone) u.phone = prof.phone;
  }
  try{
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    localStorage.setItem(SES_KEY, localId);
  }catch(e){ return; }

  /* 4. Recharge : store.js relit la base et le backoffice s'ouvre
        directement, sans redemander de mot de passe. */
  location.replace('admin.html');
};

/* Déconnexion du backoffice → signe AUSSI la session Supabase,
   pour que le CRM ne reste pas connecté après « Déconnexion ». */
document.addEventListener('click', function(e){
  if(!e.target || !e.target.closest || !e.target.closest('#btnLogout')) return;
  const SB = window.DEC_SUPABASE;
  if(!SB || !window.supabase) return;
  try{
    const sb = window.supabase.createClient(SB.url, SB.anonKey);
    sb.auth.signOut().catch(function(){});
  }catch(err){ /* silencieux */ }
}, true);

})();
