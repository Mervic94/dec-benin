/* ============================================================
   DEC — store.js v4 (espace client & administration — production)
   ------------------------------------------------------------
   Logique métier décrite par DEC :
     1. Le client s'inscrit, accède à son backoffice et transmet
        sa demande d'estimation.
     2. Le support (admin) reçoit la requête et programme une
        visite du lieu à déménager.
     3. Après la visite, le devis est envoyé SIMULTANÉMENT dans
        la messagerie du client ET par e-mail (e-mail pré-rempli
        côté support — voir LISEZ-MOI.md §7 et le dossier
        dec-benin-backend/ pour un vrai backend Vercel).

   STOCKAGE : localStorage (clé « dec-db-v1 ») — base LOCALE,
   propre à chaque navigateur. Mots de passe hachés SHA-256 + sel.

   VERSION PRODUCTION — plus aucun compte de démonstration :
     · La base démarre VIDE (aucun compte, aucune demande).
     · Le backoffice admin doit être ACTIVÉ une seule fois, sur
       l'appareil de DEC, via l'écran « Activer le backoffice »
       (connexion.html) : code d'activation + e-mail + mot de
       passe fort (12 caractères minimum).
     · Les clients créent leur compte normalement.
   ============================================================ */
window.DEC_STORE = (function(){
'use strict';

const DB_KEY  = 'dec-db-v1';
const SES_KEY = 'dec-session-v1';
const CFG     = window.DEC_CONFIG || {};
const _c      = CFG.contact || {};
const SUPPORT_EMAIL = _c.email || 'demenagementexpresscotonou@gmail.com';
const SUPPORT_NAME  = 'DEC Support';
const SALT_PREFIX   = 'DEC::v1::';

/* ---------- Statuts & parcours ----------
   « termine » = déménagement réalisé (déclic de la demande d'avis :   
   quand une demande passe à ce statut, l'espace client propose au      
   client de laisser son avis — voir espace-client.js).                 */
const STATUS = {
  'recue':         { fr:'Reçue',              en:'Received' },
  'visite':        { fr:'Visite programmée',  en:'Visit scheduled' },
  'visite-faite':  { fr:'Visite effectuée',   en:'Visit completed' },
  'devis-envoye':  { fr:'Devis envoyé',       en:'Quote sent' },
  'devis-accepte': { fr:'Devis accepté',      en:'Quote accepted' },
  'termine':       { fr:'Terminé',            en:'Completed' },
  'annulee':       { fr:'Annulée',            en:'Cancelled' }
};
const STEPS = ['recue','visite','visite-faite','devis-envoye','devis-accepte','termine'];
const CANCELLED = { 'recue':1, 'visite':1, 'visite-faite':1 };

/* ---------- Outils ---------- */
function esc(s){
  return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function uid(p){ return p + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,8); }
function nowISO(){ return new Date().toISOString(); }
function lang(){ return (window.DEC && DEC.LANG && DEC.LANG()) || 'fr'; }

function load(){
  try{ const raw = localStorage.getItem(DB_KEY); return raw ? JSON.parse(raw) : null; }
  catch(e){ return null; }
}
function save(db){ try{ localStorage.setItem(DB_KEY, JSON.stringify(db)); }catch(e){} }

async function hashPass(pass, salt){
  const data = SALT_PREFIX + salt + '::' + pass;
  if(window.crypto && crypto.subtle && window.TextEncoder){
    try{
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
      return 's2:' + Array.from(new Uint8Array(buf)).map(function(b){ return b.toString(16).padStart(2,'0'); }).join('');
    }catch(e){ /* fallback ci-dessous */ }
  }
  let h = 5381;
  for(let i=0;i<data.length;i++){ h = ((h<<5)+h+data.charCodeAt(i))|0; }
  return 'x1:' + (h>>>0).toString(16);
}

/* ---------- Dates ---------- */
function fmtDate(iso){
  if(!iso) return '—';
  const d = new Date(iso.length===10 ? iso+'T12:00:00' : iso);
  if(isNaN(d)) return iso;
  return new Intl.DateTimeFormat(lang()==='en'?'en-US':'fr-FR',{day:'numeric',month:'short',year:'numeric'}).format(d);
}
function fmtDateTime(iso){
  if(!iso) return '—';
  const d = new Date(iso);
  if(isNaN(d)) return iso;
  return new Intl.DateTimeFormat(lang()==='en'?'en-US':'fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(d);
}
function money(n){ return Number(n||0).toLocaleString(lang()==='en'?'en-US':'fr-FR'); }
function initials(name){
  return String(name||'?').trim().split(/\s+/).slice(0,2).map(function(w){ return (w[0]||'').toUpperCase(); }).join('') || '?';
}

/* ---------- Base locale (production : démarre VIDE) ---------- */
function blankDB(){
  return { users:[], requests:[], messages:[], seq:{ req:0, msg:0 }, seededAt: nowISO() };
}
async function seed(){
  let db = load();
  if(db) return db;
  db = blankDB();
  save(db);
  return db;
}

/* ---------- Activation du backoffice (UNE seule fois) ----------
   Code d'activation = garde-fou d'usage (documenté dans LISEZ-MOI.md).
   Honnêteté : dans un site statique il est techniquement lisible dans
   le code source ; quiconque l'utiliserait sur SON navigateur ne
   créerait qu'un compte vide sur ses propres données locales. La vraie
   sécurité (table admin + bcrypt + JWT) arrive avec le backend Vercel
   — dossier dec-benin-backend/. */
const SETUP_CODE = 'DEC-ACTIVER-2026';
function adminExists(){
  return db().users.some(function(u){ return u.role === 'admin'; });
}
function needsSetup(){ return !adminExists(); }
async function setupAdmin(code, email, pass){
  if(adminExists()) return { ok:false, error:'Le backoffice est déjà activé sur cet appareil. Connectez-vous.' };
  if(String(code||'').trim() !== SETUP_CODE) return { ok:false, error:'Code d’activation incorrect.' };
  const em = String(email||'').trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return { ok:false, error:'Adresse e-mail invalide.' };
  if(String(pass||'').length < 12) return { ok:false, error:'Mot de passe : 12 caractères minimum (production).' };
  const salt = uid('sl');
  const u = { id: uid('u'), role:'admin', name:'DEC Support', email:em,
    phone:(CFG.contact&&CFG.contact.phoneDisplay)||'',
    salt:salt, passHash: await hashPass(pass, salt), createdAt: nowISO() };
  db().users.push(u);
  localStorage.setItem(SES_KEY, u.id);
  commit({type:'auth'});
  renderAuthUI();
  return { ok:true, user:u };
}

let DB = null;
let READY = false;
const listeners = [];
function on(fn){ listeners.push(fn); }
function emit(ev){ listeners.forEach(function(f){ try{ f(ev); }catch(e){} }); }
function commit(ev){ save(DB); emit(ev||{type:'change'}); }

if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', function(){ seed().then(function(db){ DB = db; READY = true; emit({type:'ready'}); renderAuthUI(); }); });
}else{
  seed().then(function(db){ DB = db; READY = true; emit({type:'ready'}); renderAuthUI(); });
}
/* Synchronisation entre onglets (aperçu client + admin côte à côte) */
window.addEventListener('storage', function(e){
  if(e.key === DB_KEY){ DB = load(); emit({type:'external'}); }
});

function db(){ return DB || blankDB(); }

/* ============================================================
   COMPTES
   ============================================================ */
function currentUser(){
  const id = localStorage.getItem(SES_KEY);
  if(!id) return null;
  if(!READY || !DB) return null; /* base pas encore chargée : on ne décide rien */
  const u = db().users.filter(function(x){ return x.id === id; })[0];
  if(!u){ localStorage.removeItem(SES_KEY); return null; }
  return u;
}
function userById(id){ return db().users.filter(function(u){ return u.id === id; })[0] || null; }

async function register(data){
  const name  = String(data.name||'').trim();
  const email = String(data.email||'').trim().toLowerCase();
  const phone = String(data.phone||'').trim();
  const pass  = String(data.pass||'');
  if(name.length < 2) return { ok:false, error:"Merci d'indiquer votre nom complet." };
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok:false, error:'Adresse e-mail invalide.' };
  if(phone.replace(/\D/g,'').length < 8) return { ok:false, error:'Numéro de téléphone invalide (8 chiffres minimum).' };
  if(pass.length < 6) return { ok:false, error:'Mot de passe : 6 caractères minimum.' };
  if(db().users.some(function(u){ return u.email.toLowerCase() === email; }))
    return { ok:false, error:'Un compte existe déjà avec cet e-mail. Connectez-vous.' };
  const salt = uid('sl');
  const u = { id: uid('u'), role:'client', name:name, email:email, phone:phone,
              salt:salt, passHash: await hashPass(pass,salt), createdAt: nowISO() };
  db().users.push(u);
  localStorage.setItem(SES_KEY, u.id);
  commit({type:'auth'});
  return { ok:true, user:u };
}
async function login(email, pass){
  email = String(email||'').trim().toLowerCase();
  const u = db().users.filter(function(x){ return x.email.toLowerCase() === email; })[0];
  const h = await hashPass(String(pass||''), u ? u.salt : 'none');
  if(!u || h !== u.passHash) return { ok:false, error:'E-mail ou mot de passe incorrect.' };
  localStorage.setItem(SES_KEY, u.id);
  commit({type:'auth'});
  return { ok:true, user:u };
}
function logout(){
  localStorage.removeItem(SES_KEY);
  commit({type:'auth'});
  renderAuthUI();
}
async function changePassword(userId, oldPass, newPass){
  const u = userById(userId);
  if(!u) return { ok:false, error:'Compte introuvable.' };
  const hOld = await hashPass(String(oldPass||''), u.salt);
  if(hOld !== u.passHash) return { ok:false, error:'Mot de passe actuel incorrect.' };
  if(String(newPass||'').length < 6) return { ok:false, error:'Nouveau mot de passe : 6 caractères minimum.' };
  u.salt = uid('sl');
  u.passHash = await hashPass(String(newPass), u.salt);
  commit({type:'user'});
  return { ok:true };
}
function updateProfile(userId, patch){
  const u = userById(userId);
  if(!u) return { ok:false, error:'Compte introuvable.' };
  if(patch.name && String(patch.name).trim().length >= 2) u.name = String(patch.name).trim();
  if(patch.phone != null) u.phone = String(patch.phone).trim();
  commit({type:'user'});
  return { ok:true, user:u };
}

/* ============================================================
   DEMANDES D'ESTIMATION
   ============================================================ */
function nextRef(){
  const d = db();
  d.seq.req += 1;
  return 'DEC-' + new Date().getFullYear() + '-' + String(d.seq.req).padStart(3,'0');
}
function createRequest(userId, data){
  const u = userById(userId);
  if(!u) return null;
  const req = {
    id: uid('r'), ref: nextRef(), userId: userId,
    housingId: data.housingId||'', housingLabel: data.housingLabel||'', vol: data.vol||'',
    from: data.from||'', to: data.to||'', km: (typeof data.km==='number'?data.km:null), intl: !!data.intl,
    service: data.service||'standard', express: !!data.express, options: data.options||[],
    /* Récapitulatif complet venu du parcours d'estimation (devis.html) :
       inventaire avec quantités, distance, créneau, étages, ascenseur. */
    inventory: Array.isArray(data.inventory) ? data.inventory : [],
    totalQty:  Number(data.totalQty)||0,
    invVol:    data.invVol||'',
    dist:      data.dist||'',
    slot:      data.slot||'',
    fromFloor: data.fromFloor||'', toFloor: data.toFloor||'', lift: data.lift||'',
    clientName: String(data.clientName||'').trim(),
    phone:      String(data.phone||'').trim(),
    dateWanted: data.dateWanted||'', notes: String(data.notes||'').trim(),
    status:'recue', createdAt: nowISO(), updatedAt: nowISO(),
    visit: null, quote: null, estimatorRef: data.ref||null
  };
  db().requests.push(req);
  sysMsg(req.id, 'support',
    'Merci ! Votre demande '+req.ref+' est bien reçue par DEC. Notre équipe la vérifie et vous contacte pour programmer la visite technique du lieu à déménager. Vous recevrez votre devis ici et par e-mail.');
  commit({type:'request'});
  return req;
}
function getRequest(id){ return db().requests.filter(function(r){ return r.id === id; })[0] || null; }
function listRequests(filter){
  const all = db().requests.slice().sort(function(a,b){ return b.createdAt < a.createdAt ? -1 : 1; });
  if(filter && filter.userId) return all.filter(function(r){ return r.userId === filter.userId; });
  return all;
}
function setStatus(id, status, noteFr){
  const r = getRequest(id);
  if(!r) return null;
  r.status = status;
  r.updatedAt = nowISO();
  if(noteFr) sysMsg(id,'support',noteFr);
  commit({type:'request'});
  return r;
}
function cancelRequest(id, byWho){
  const r = getRequest(id);
  if(!r || !CANCELLED[r.status]) return null;
  r.status = 'annulee'; r.updatedAt = nowISO();
  sysMsg(id,'support', byWho==='admin'
    ? 'Cette demande a été annulée par DEC. Contactez-nous sur WhatsApp pour la relancer.'
    : 'Le client a annulé cette demande.');
  commit({type:'request'});
  return r;
}
/* Suppression DÉFINITIVE d'une demande par son propriétaire.
   La demande ET sa conversation (messages) disparaissent de la base.
   Toujours appelée après la modale de confirmation (confirmDialog). */
function deleteRequest(id, byWho){
  const d = db();
  const idx = d.requests.map(function(r){ return r.id; }).indexOf(id);
  if(idx < 0) return false;
  d.requests.splice(idx, 1);
  d.messages = d.messages.filter(function(m){ return m.threadId !== id; });
  commit({type:'request'});
  return true;
}

/* ---------- Visite technique ---------- */
function scheduleVisit(id, v){
  const r = getRequest(id);
  if(!r || r.status !== 'recue') return null;
  r.visit = { date: v.date||'', time: v.time||'', place: v.place||r.from, note: String(v.note||'').trim(), doneAt: null };
  r.status = 'visite'; r.updatedAt = nowISO();
  const u = userById(r.userId);
  sysMsg(id,'support',
    'Visite technique programmée : '+fmtDate(r.visit.date)+' à '+r.visit.time+
    (r.visit.place ? ' — lieu : '+r.visit.place : '')+
    '. Un agent DEC se présentera sur place. '+
    (r.visit.note ? ('Note : '+r.visit.note+' ') : '')+
    'Après cette visite, votre devis ferme arrive dans votre messagerie et par e-mail'+(u&&u.email?' ('+u.email+')':'')+'.');
  commit({type:'visit'});
  return r;
}
function markVisitDone(id){
  const r = getRequest(id);
  if(!r || r.status !== 'visite') return null;
  if(r.visit && !r.visit.doneAt) r.visit.doneAt = nowISO();
  r.status = 'visite-faite'; r.updatedAt = nowISO();
  sysMsg(id,'support','Visite technique effectuée. Votre devis ferme est en préparation — il arrive dans quelques heures dans votre messagerie et par e-mail.');
  commit({type:'visit'});
  return r;
}

/* ---------- Devis (messagerie + e-mail simultanés) ---------- */
function sendQuote(id, q){
  const r = getRequest(id);
  if(!r || r.status !== 'visite-faite') return null;
  r.quote = { amount: Number(q.amount)||0, validity: Number(q.validity)||15, detail: String(q.detail||'').trim(), sentAt: nowISO() };
  r.status = 'devis-envoye'; r.updatedAt = nowISO();
  const d = r.quote;
  sysMsg(id,'support','Votre devis est disponible ! Montant : '+money(d.amount)+' FCFA — validité '+d.validity+' jours.'+(d.detail?' Détail : '+d.detail:'')+' Acceptez-le directement ici ou répondez à cet e-mail.');
  commit({type:'quote'});
  return r;
}
function acceptQuote(id){
  const r = getRequest(id);
  if(!r || r.status !== 'devis-envoye') return null;
  r.status = 'devis-accepte'; r.updatedAt = nowISO();
  sysMsg(id,'client','Le client a accepté le devis '+r.ref+' ('+money(r.quote.amount)+' FCFA). DEC le contacte pour confirmer le créneau et l\'acompte.');
  commit({type:'quote'});
  return r;
}

/* ---------- Déménagement terminé ----------
   Dernière étape du parcours : DEC passe la demande à « termine »
   via setStatus(id,'termine', message). Le client est notifié en
   messagerie et son espace lui propose alors de laisser un avis
   (voir espace-client.js). */

/* ---------- Avis client (suivi local de la proposition) ----------
   avisStatut : absent = pas encore proposé · 'refuse' = client a
   décliné (on ne repropose jamais) · 'donne' = avis transmis
   (API publiée, ou WhatsApp en mode dégradé sans backend).        */
function setAvis(id, avisStatut, avisData){
  const r = getRequest(id);
  if(!r) return null;
  r.avisStatut = avisStatut;
  if(avisData) r.avisData = avisData;
  r.updatedAt = nowISO();
  commit({type:'avis'});
  return r;
}

/* ---------- E-mail pré-rempli (démo) ---------- */
/* Ligne inventaire « 1× Canapé 3 places, 4× Chaise… » avec quantités. */
function invText(list){
  const L = lang();
  return (list||[]).map(function(it){
    return it.qty + '× ' + (L==='en' ? (it.en||it.fr) : (it.fr||it.en));
  }).join(', ');
}
/* mailto client → support : récapitulatif COMPLET de la demande.
   Ouvre l'appli e-mail du client, pré-remplie vers le Gmail de DEC,
   prête à envoyer — il ne reste qu'à appuyer sur « Envoyer ». */
function mailtoRecap(rc){
  rc = rc || {};
  const L = lang();
  const inv = invText(rc.inventory);
  const totalQty = Number(rc.totalQty)||0;
  const invLine = inv
    ? inv + (totalQty ? '  —  ' + totalQty + (L==='en' ? ' items total' : ' articles au total') : '')
    : (totalQty ? totalQty + (L==='en' ? ' items' : ' articles') : '—');
  const NL = '\n';
  const subj = (L==='en' ? 'Quote request ' : 'Demande de devis ')
    + (rc.ref||'') + (rc.name ? ' — ' + rc.name : '') + ' — DEC';
  const body = (L==='en'
    ? ['Hello DEC,', '', 'My quote request — ' + (rc.ref||''), '',
       'Name: ' + (rc.name||'—'),
       'Phone: ' + (rc.phone||'—'),
       'Housing: ' + (rc.housingLabel||'—'),
       'Pickup: ' + (rc.fromTxt||rc.from||'—'),
       'Drop-off: ' + (rc.toTxt||rc.to||'—'),
       'Distance: ' + (rc.distTxt||rc.dist||'—'),
       'Volume: ' + (rc.invVol||rc.vol||'—'),
       'Inventory (' + totalQty + ' items): ' + invLine,
       'Service: ' + (rc.express===false ? 'Flex — from 7 days' : 'Express — 24/48h'),
       'Options: ' + ((rc.opts&&rc.opts.length) ? rc.opts.join(', ') : 'none'),
       'Preferred date: ' + (rc.dateTxt||rc.dateWanted||'—') + (rc.slot ? ' · Slot: ' + rc.slot : ''),
       'Floors: pickup ' + (rc.fromFloor||'—') + ' / drop-off ' + (rc.toFloor||'—'),
       'Lift: ' + (rc.liftTxt||rc.lift||'—'),
       'Notes: ' + (rc.notes||'—'), '',
       'Please schedule the technical visit and send me my firm quote — here and by email.'].join(NL)
    : ['Bonjour DEC,', '', 'Ma demande de devis — ' + (rc.ref||''), '',
       'Nom : ' + (rc.name||'—'),
       'Téléphone : ' + (rc.phone||'—'),
       'Logement : ' + (rc.housingLabel||'—'),
       'Départ : ' + (rc.fromTxt||rc.from||'—'),
       'Arrivée : ' + (rc.toTxt||rc.to||'—'),
       'Distance : ' + (rc.distTxt||rc.dist||'—'),
       'Volume : ' + (rc.invVol||rc.vol||'—'),
       'Inventaire (' + totalQty + (L==='en' ? ' items' : ' articles') + ') : ' + invLine,
       'Service : ' + (rc.express===false ? 'Flex — dès 7 jours' : 'Express — 24/48h'),
       'Options : ' + ((rc.opts&&rc.opts.length) ? rc.opts.join(', ') : 'aucune'),
       'Date souhaitée : ' + (rc.dateTxt||rc.dateWanted||'—') + (rc.slot ? ' · Créneau : ' + rc.slot : ''),
       'Étages : départ ' + (rc.fromFloor||'—') + ' / arrivée ' + (rc.toFloor||'—'),
       'Ascenseur : ' + (rc.liftTxt||rc.lift||'—'),
       'Précisions : ' + (rc.notes||'—'), '',
       "Merci de programmer la visite technique et de m'envoyer mon devis ferme — dans mon espace et par e-mail."].join(NL))
    + NL + '— ' + (L==='en' ? 'Sent from the DEC website' : 'Envoyé depuis le site DEC') + ' (devis.html)';
  return 'mailto:' + SUPPORT_EMAIL
    + '?subject=' + encodeURIComponent(subj)
    + '&body=' + encodeURIComponent(body);
}
/* Variante depuis une demande enregistrée (espace client / admin). */
function mailtoRequest(id){
  const r = getRequest(id); if(!r) return '';
  const u = userById(r.userId);
  return mailtoRecap({
    ref: r.estimatorRef || r.ref,
    name: (r.clientName || (u ? u.name : '')),
    phone: r.phone || (u ? u.phone : ''),
    housingLabel: r.housingLabel,
    fromTxt: r.from, toTxt: r.to,
    distTxt: (typeof r.km === 'number' ? '≈ ' + r.km + ' km' : (r.dist||'—')),
    invVol: r.invVol || r.vol,
    totalQty: r.totalQty,
    inventory: r.inventory,
    express: r.express,
    opts: r.options||[],
    dateWanted: r.dateWanted, slot: r.slot,
    fromFloor: r.fromFloor, toFloor: r.toFloor, lift: r.lift,
    notes: r.notes
  });
}
function mailtoVisit(id){
  const r = getRequest(id); if(!r) return '';
  const u = userById(r.userId);
  const subj = 'Visite technique programmée — '+r.ref+' — DEC Déménagement Express';
  const body = 'Bonjour '+(u?u.name:'')+',\n\n'
    + 'Suite à votre demande d\'estimation '+r.ref+', DEC a programmé la visite technique de votre logement.\n\n'
    + 'Date : '+fmtDate(r.visit&&r.visit.date)+'\n'
    + 'Heure : '+(r.visit&&r.visit.time||'—')+'\n'
    + 'Lieu : '+((r.visit&&r.visit.place)||r.from)+'\n\n'
    + 'Après cette visite, votre devis ferme vous sera envoyé par e-mail et dans votre espace client.\n\n'
    + SUPPORT_NAME+'\n'+SUPPORT_EMAIL;
  return 'mailto:'+(u?u.email:'')+'?subject='+encodeURIComponent(subj)+'&body='+encodeURIComponent(body)+'&cc='+encodeURIComponent(SUPPORT_EMAIL);
}
function mailtoQuote(id){
  const r = getRequest(id); if(!r || !r.quote) return '';
  const u = userById(r.userId);
  const subj = 'Votre devis '+r.ref+' — DEC Déménagement Express';
  const body = 'Bonjour '+(u?u.name:'')+',\n\n'
    + 'Suite à la visite technique, voici votre devis ferme '+r.ref+' :\n\n'
    + 'Trajet : '+r.from+' → '+r.to+'\n'
    + 'Volume estimé : '+r.vol+'\n'
    + 'Montant : '+money(r.quote.amount)+' FCFA\n'
    + 'Validité : '+r.quote.validity+' jours\n'
    + (r.quote.detail ? ('Détail : '+r.quote.detail+'\n') : '')
    + '\nPour accepter : répondez à cet e-mail ou confirmez dans votre espace client.\n'
    + 'Paiement : MTN MoMo, Moov Money, Celtiis Cash, Wave ou espèces — 30 % à la réservation, le solde à la livraison.\n\n'
    + SUPPORT_NAME+'\n'+SUPPORT_EMAIL;
  return 'mailto:'+(u?u.email:'')+'?subject='+encodeURIComponent(subj)+'&body='+encodeURIComponent(body)+'&cc='+encodeURIComponent(SUPPORT_EMAIL);
}

/* ============================================================
   MESSAGERIE
   ============================================================ */
function sysMsg(threadId, from, text){
  db().messages.push({ id: uid('m'), threadId: threadId, from: from, text: text,
    at: nowISO(), readClient: from==='client', readSupport: from!=='client' });
}
function sendMessage(threadId, from, text){
  text = String(text||'').trim();
  if(!text) return null;
  sysMsg(threadId, from, text);
  commit({type:'message'});
  return true;
}
function listMessages(threadId){
  return db().messages.filter(function(m){ return m.threadId === threadId; })
    .sort(function(a,b){ return a.at < b.at ? -1 : 1; });
}
function markThreadRead(threadId, role){
  let changed = false;
  db().messages.forEach(function(m){
    if(m.threadId !== threadId) return;
    if(role==='client' && !m.readClient){ m.readClient = true; changed = true; }
    if(role==='support' && !m.readSupport){ m.readSupport = true; changed = true; }
  });
  if(changed) commit({type:'read'});
}
function unreadCount(role, userId){
  let n = 0;
  const mine = db().requests.filter(function(r){ return !userId || r.userId === userId; }).map(function(r){ return r.id; });
  db().messages.forEach(function(m){
    if(mine.indexOf(m.threadId) < 0) return;
    if(role==='client' && m.from!=='client' && !m.readClient) n++;
    if(role==='support' && m.from==='client' && !m.readSupport) n++;
  });
  return n;
}
/* Fil = demande. Retourne les demandes enrichies (client, dernier message, non-lus). */
function threads(role, userId){
  return listRequests(userId ? { userId:userId } : null).map(function(r){
    const msgs = listMessages(r.id);
    const last = msgs.length ? msgs[msgs.length-1] : null;
    let unread = 0;
    msgs.forEach(function(m){
      if(role==='client' && m.from!=='client' && !m.readClient) unread++;
      if(role==='support' && m.from==='client' && !m.readSupport) unread++;
    });
    return { request:r, client: userById(r.userId), last: last, unread: unread };
  });
}

/* ============================================================
   STATISTIQUES / ADMINISTRATION
   ============================================================ */
function stats(){
  const rs = db().requests;
  const by = {};
  Object.keys(STATUS).forEach(function(k){ by[k] = rs.filter(function(r){ return r.status===k; }).length; });
  const soon = rs.filter(function(r){ return r.status==='visite' && r.visit && r.visit.date; })
    .sort(function(a,b){ return a.visit.date < b.visit.date ? -1 : 1; });
  return {
    clients: db().users.filter(function(u){ return u.role==='client'; }).length,
    requests: rs.length,
    byStatus: by,
    visitsUpcoming: soon,
    quotesSent: by['devis-envoye'] + by['devis-accepte'],
    unreadSupport: unreadCount('support')
  };
}
function users(){
  return db().users.slice().sort(function(a,b){ return a.createdAt < b.createdAt ? 1 : -1; });
}
function exportJson(){
  return JSON.stringify(load()||blankDB(), null, 2);
}
function purgeAll(){
  localStorage.removeItem(DB_KEY);
  localStorage.removeItem(SES_KEY);
  DB = blankDB();
  save(DB);
  commit({type:'purge'});
  renderAuthUI();
  return Promise.resolve(DB);
}

/* ---------- Interface d'entête (Connexion / Mon espace / Administration) ---------- */
function spaceHref(u){ return u ? (u.role==='admin' ? 'admin.html' : 'espace-client.html') : 'connexion.html'; }
/* Crée les emplacements compte s'ils manquent (ex. header collé en dur
   par l'utilisateur sur son site live) — sans rien casser sinon. */
function ensureSlots(){
  const head = document.querySelector('.site-head .head-right');
  if(head && !document.getElementById('headAccount')){
    const span = document.createElement('span');
    span.className = 'head-account';
    span.id = 'headAccount';
    head.insertBefore(span, head.querySelector('.btn') || null);
  }
  const mnav = document.getElementById('mobileNav');
  if(mnav && !document.getElementById('mnavAccount')){
    const a = document.createElement('a');
    a.href = 'connexion.html';
    a.id = 'mnavAccount';
    const n = mnav.querySelectorAll('a').length + 1;
    a.innerHTML = '<small>' + String(n).padStart(2,'0') + '</small><span>Connexion</span>';
    mnav.appendChild(a);
  }
}
function renderAuthUI(){
  ensureSlots();
  const u = currentUser();
  const L = lang();
  const ha = document.getElementById('headAccount');
  if(ha){
    ha.innerHTML = u
      ? '<a class="ha-chip" href="'+spaceHref(u)+'" title="'+esc(u.name)+'">'
        + '<span class="avatar">'+esc(initials(u.name))+'</span>'
        + '<span>'+(u.role==='admin' ? (L==='en'?'Administration':'Administration') : (L==='en'?'My space':'Mon espace'))+'</span></a>'
      : '<a class="btn btn-ghost btn-head" href="connexion.html">'+(L==='en'?'Sign in':'Connexion')+'</a>';
  }
  const ma = document.getElementById('mnavAccount');
  if(ma){
    const num = (ma.querySelector('small')||{}).textContent || '';
    const label = u
      ? (u.role==='admin' ? 'Administration' : (L==='en'?'My space':'Mon espace'))
      : (L==='en'?'Sign in':'Connexion');
    ma.setAttribute('href', spaceHref(u));
    ma.innerHTML = '<small>'+esc(num)+'</small><span>'+esc(label)+'</span>';
  }
}
if(window.DEC && DEC.onLangChange) DEC.onLangChange(function(){ renderAuthUI(); });

/* ============================================================
   MODALE DE CONFIRMATION (accessible, Promise<boolean>)
   Remplace window.confirm() partout : une demande de
   confirmation s'affiche, l'action n'est exécutée qu'après OK.
   ============================================================ */
function confirmDialog(opts){
  opts = opts || {};
  const L = lang();
  const title = opts.title || (L==='en' ? 'Please confirm' : 'Confirmer ?');
  const msg   = opts.message || '';
  const okTxt = opts.okLabel || (L==='en' ? 'OK, confirm' : 'OK, confirmer');
  const koTxt = opts.cancelLabel || (L==='en' ? 'Cancel' : 'Annuler');
  return new Promise(function(resolve){
    let ov = document.getElementById('decModalOv');
    if(!ov){
      ov = document.createElement('div');
      ov.id = 'decModalOv';
      ov.className = 'dec-modal-ov';
      ov.innerHTML =
        '<div class="dec-modal" role="dialog" aria-modal="true" aria-labelledby="decModalT" aria-describedby="decModalM">'+
          '<div class="dec-modal-ic" aria-hidden="true">!</div>'+
          '<h3 class="dec-modal-t" id="decModalT"></h3>'+
          '<p class="dec-modal-m" id="decModalM"></p>'+
          '<div class="dec-modal-actions">'+
            '<button type="button" class="dec-mbtn ghost" id="decModalKo"></button>'+
            '<button type="button" class="dec-mbtn solid" id="decModalOk"></button>'+
          '</div>'+
        '</div>';
      document.body.appendChild(ov);
    }
    ov.classList.toggle('is-danger', String(opts.tone || 'danger') === 'danger');
    const box = ov.querySelector('.dec-modal');
    ov.querySelector('#decModalT').textContent = title;
    ov.querySelector('#decModalM').textContent = msg;
    const okB = ov.querySelector('#decModalOk');
    const koB = ov.querySelector('#decModalKo');
    okB.textContent = okTxt; koB.textContent = koTxt;
    ov.hidden = false;
    document.body.style.overflow = 'hidden';
    function done(val){
      ov.hidden = true;
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      resolve(val);
    }
    function onKey(e){
      if(e.key === 'Escape') done(false);
      if(e.key === 'Tab'){
        const f = [koB, okB];
        const i = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      }
    }
    okB.onclick = function(){ done(true); };
    koB.onclick = function(){ done(false); };
    ov.onclick = function(e){ if(e.target === ov) done(false); };
    document.addEventListener('keydown', onKey);
    koB.focus();
    if(box && box.animate){ try{ box.animate([{transform:'scale(.94)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:160,easing:'ease-out'}); }catch(e){} }
  });
}

/* Redirige si non autorisé. Retourne l'utilisateur ou null (page doit s'arrêter). */
function requireAuth(role){
  const u = currentUser();
  if(!u){
    const back = location.pathname.split('/').pop() + (location.hash||'');
    location.replace('connexion.html?redirect=' + encodeURIComponent(back));
    return null;
  }
  if(role === 'admin' && u.role !== 'admin'){
    location.replace('espace-client.html');
    return null;
  }
  return u;
}

/* ---------- API publique ---------- */
return {
  STATUS: STATUS, STEPS: STEPS, SUPPORT_EMAIL: SUPPORT_EMAIL,
  on: on, ready: function(){ return READY; },
  currentUser: currentUser, userById: userById, users: users,
  register: register, login: login, logout: logout,
  needsSetup: needsSetup, setupAdmin: setupAdmin,
  changePassword: changePassword, updateProfile: updateProfile,
  createRequest: createRequest, getRequest: getRequest, listRequests: listRequests,
  setStatus: setStatus, cancelRequest: cancelRequest, deleteRequest: deleteRequest,
  confirmDialog: confirmDialog,
  scheduleVisit: scheduleVisit, markVisitDone: markVisitDone,
  sendQuote: sendQuote, acceptQuote: acceptQuote, setAvis: setAvis,
  mailtoVisit: mailtoVisit, mailtoQuote: mailtoQuote,
  mailtoRecap: mailtoRecap, mailtoRequest: mailtoRequest, invText: invText,
  sendMessage: sendMessage, listMessages: listMessages,
  markThreadRead: markThreadRead, unreadCount: unreadCount, threads: threads,
  stats: stats, exportJson: exportJson, purgeAll: purgeAll,
  renderAuthUI: renderAuthUI, requireAuth: requireAuth,
  esc: esc, initials: initials, fmtDate: fmtDate, fmtDateTime: fmtDateTime, money: money
};
})();
