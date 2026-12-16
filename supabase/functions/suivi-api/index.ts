// ============================================================================
// DEC — Edge Function « suivi-api »
// ----------------------------------------------------------------------------
// Passerelle MESSAGERIE côté client (espace-client.html) :
// le navigateur du client n'a PAS de compte Supabase → il parle à la base
// uniquement à travers cette fonction, qui applique les règles que la RLS
// ne peut pas exprimer pour un visiteur anonyme :
//   1. Vérifie la paire RÉFÉRENCE + TÉLÉPHONE contre quote_requests
//      (impossible de lire ou d'alimenter le fil de quelqu'un d'autre) ;
//   2. Limite le débit par action (anti-énumération, anti-spam) ;
//   3. Écrit les messages du client dans devis_messages (sender='client') ;
//   4. Prévient l'équipe DEC par e-mail (Resend) à chaque message client.
// L'équipe, elle, répond directement depuis le CRM (crm.html) via la RLS.
//
// ACTIONS (POST JSON) :
//   { action:"lookup", reference, phone }        → devis + messages (100)
//   { action:"poll",   reference, phone, since } → messages depuis « since »
//   { action:"send",   reference, phone, body }  → message client enregistré
//   { action:"read",   reference, phone, ids[] } → marquer lus côté client
//
// DÉPLOIEMENT (une fois) :
//   1) Supabase → Edge Functions → Create a new function → « suivi-api »
//      (éditeur web : coller CE fichier)  — ou CLI :
//      npx supabase functions deploy suivi-api --project-ref meuqxorqaolhxaxzbxbt
//   2) ⚠️ Configurer la fonction : « Verify JWT with Supabase Auth helper »
//      = DÉSACTIVÉ (le client n'a pas de JWT ; la sécurité = paire
//      référence+téléphone + limites de débit ci-dessous).
//   3) Secrets (partagés avec devis-notify) : RESEND_API_KEY déjà présent ;
//      DEC_EMAIL / RESEND_FROM optionnels. Sans RESEND_API_KEY la fonction
//      fonctionne quand même — l'e-mail d'alerte est simplement sauté.
// ============================================================================

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "");
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const DEC_EMAIL = Deno.env.get("DEC_EMAIL") ?? "demenagementexpresscotonou@gmail.com";
const RESEND_FROM = Deno.env.get("RESEND_FROM") ?? "DEC Notifications <onboarding@resend.dev>";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json",
};
const MAX_BODY = 16 * 1024;          // octets — garde-fou requête
const MAX_MSG = 2000;                // caractères — aligné sur la table
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|\+00:00)$/;

// ---------------------------------------------------------------------------
// Réponses
// ---------------------------------------------------------------------------
function json(obj: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(obj), { status, headers: CORS });
}

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ---------------------------------------------------------------------------
// Téléphone : comparaison souple (formats saisis variés)
// ---------------------------------------------------------------------------
function digits(s: string): string { return String(s ?? "").replace(/\D/g, ""); }
function last8(s: string): string { return digits(s).slice(-8); }

// ---------------------------------------------------------------------------
// Limiteur de débit mémoire (par instance de fonction) + garde DB anti-spam.
// lookup 20/10 min · poll 120/10 min · send 8/15 min · read 60/10 min
// ---------------------------------------------------------------------------
const hits = new Map<string, number[]>();
const LIMITS: Record<string, [number, number]> = {
  lookup: [20, 600_000],
  poll: [120, 600_000],
  send: [8, 900_000],
  read: [60, 600_000],
};
function allow(key: string): boolean {
  const conf = LIMITS[key.split("|", 1)[0]] ?? [30, 600_000];
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < conf[1]);
  if (arr.length >= conf[0]) { hits.set(key, arr); return false; }
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t > 900_000)) hits.delete(k);
  }
  return true;
}

// ---------------------------------------------------------------------------
// PostgREST (clé service_role — jamais exposée au navigateur)
// ---------------------------------------------------------------------------
function sbHeaders(extra: Record<string, string> = {}): HeadersInit {
  return Object.assign({
    apikey: SERVICE_ROLE,
    Authorization: "Bearer " + SERVICE_ROLE,
    "Content-Type": "application/json",
  }, extra);
}

type Devis = {
  reference: string; client_name: string; phone: string; status: string;
  created_at: string; departure_city: string; arrival_city: string;
};

async function verifyDevis(reference: string, phone: string): Promise<Devis | null> {
  const url = SUPABASE_URL + "/rest/v1/quote_requests" +
    "?select=reference,client_name,phone,status,created_at,departure_city,arrival_city" +
    "&reference=eq." + encodeURIComponent(reference);
  try {
    const res = await fetch(url, { headers: sbHeaders() });
    if (!res.ok) return null;
    const rows = await res.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) return null;
    if (last8(String(row.phone ?? "")) !== last8(phone)) return null;
    return row as Devis;
  } catch { return null; }
}

type Msg = {
  id: string; sender: string; body: string; created_at: string;
  read_client: boolean; read_equipe: boolean;
};

async function getMessages(reference: string, since: string | null): Promise<Msg[]> {
  let url = SUPABASE_URL + "/rest/v1/devis_messages" +
    "?select=id,sender,body,created_at,read_client,read_equipe" +
    "&devis_ref=eq." + encodeURIComponent(reference) +
    "&order=created_at.asc&limit=100";
  if (since && ISO_RE.test(since)) url += "&created_at=gt." + encodeURIComponent(since);
  try {
    const res = await fetch(url, { headers: sbHeaders() });
    if (!res.ok) return [];
    return (await res.json()) as Msg[];
  } catch { return []; }
}

async function countRecentClient(reference: string, minutes: number): Promise<number> {
  const since = new Date(Date.now() - minutes * 60_000).toISOString();
  const url = SUPABASE_URL + "/rest/v1/devis_messages" +
    "?select=id&devis_ref=eq." + encodeURIComponent(reference) +
    "&sender=eq.client&created_at=gte." + since;
  try {
    const res = await fetch(url, { headers: sbHeaders() });
    if (!res.ok) return 0;
    const rows = await res.json();
    return Array.isArray(rows) ? rows.length : 0;
  } catch { return 0; }
}

async function insertMessage(reference: string, body: string): Promise<Msg | null> {
  const url = SUPABASE_URL + "/rest/v1/devis_messages";
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: sbHeaders({ Prefer: "return=representation" }),
      body: JSON.stringify({ devis_ref: reference, sender: "client", body }),
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) ? rows[0] ?? null : null;
  } catch { return null; }
}

async function markRead(reference: string, ids: string[]): Promise<number> {
  const url = SUPABASE_URL + "/rest/v1/devis_messages" +
    "?devis_ref=eq." + encodeURIComponent(reference) +
    "&id=in.(" + ids.map(encodeURIComponent).join(",") + ")";
  try {
    const res = await fetch(url, {
      method: "PATCH",
      headers: sbHeaders({ Prefer: "return=minimal" }),
      body: JSON.stringify({ read_client: true }),
    });
    return res.ok ? ids.length : 0;
  } catch { return 0; }
}

// ---------------------------------------------------------------------------
// Alerte e-mail à l'équipe (best effort — jamais bloquant)
// ---------------------------------------------------------------------------
async function notifyTeam(d: Devis, body: string): Promise<void> {
  if (!RESEND_API_KEY) return;
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;color:#1f2430">
    <div style="background:#6e1423;color:#fff;padding:14px 22px;border-radius:8px 8px 0 0">
      <h2 style="margin:0;font-size:16px">DEC — Nouveau message client</h2>
    </div>
    <div style="border:1px solid #e5e7eb;border-top:0;padding:20px;border-radius:0 0 8px 8px;font-size:14px">
      <p><b>Référence :</b> ${esc(d.reference)} — <b>${esc(d.client_name)}</b></p>
      <p style="background:#f6f3ee;border-left:4px solid #6e1423;padding:12px;margin:12px 0;white-space:pre-wrap">${esc(body)}</p>
      <p><a href="https://decbenin.vercel.app/crm.html" style="background:#6e1423;color:#fff;text-decoration:none;padding:9px 16px;border-radius:6px">Répondre dans le CRM</a></p>
      <p style="color:#9ca3af;font-size:12px;margin-top:16px">E-mail automatique — messagerie devis_messages.</p>
    </div>
  </div>`;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + RESEND_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [DEC_EMAIL],
        subject: "Message client " + d.reference + " — " + (d.client_name ?? "Client"),
        html,
      }),
    });
  } catch { /* silencieux : la réponse au client est déjà prête */ }
}

// ---------------------------------------------------------------------------
// Point d'entrée
// ---------------------------------------------------------------------------
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "méthode interdite" }, 405);
  if (!SUPABASE_URL || !SERVICE_ROLE) {
    return json({ ok: false, error: "configuration serveur incomplète" }, 500);
  }

  const cl = Number(req.headers.get("content-length") ?? "0");
  if (cl > MAX_BODY) return json({ ok: false, error: "requête trop volumineuse" }, 413);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ ok: false, error: "JSON invalide" }, 400); }

  const action = String(b.action ?? "");
  const reference = String(b.reference ?? "").trim();
  const phone = String(b.phone ?? "").trim();

  if (!LIMITS[action]) return json({ ok: false, error: "action inconnue" }, 400);
  if (!/^[A-Za-z0-9_-]{4,32}$/.test(reference)) return json({ ok: false, error: "référence invalide" }, 400);
  if (digits(phone).length < 8) return json({ ok: false, error: "téléphone invalide" }, 400);
  if (!allow(action + "|" + reference + "|" + last8(phone))) {
    return json({ ok: false, error: "Trop de tentatives — réessayez dans quelques minutes." }, 429);
  }

  const devis = await verifyDevis(reference, phone);
  if (!devis) {
    return json({
      ok: false,
      code: "not_found",
      error: "Aucune demande ne correspond à cette référence et ce téléphone.",
    }, 404);
  }

  if (action === "lookup") {
    const messages = await getMessages(reference, null);
    return json({
      ok: true,
      devis: {
        reference: devis.reference,
        client_name: devis.client_name,
        status: devis.status,
        created_at: devis.created_at,
        trajet: devis.departure_city + " → " + devis.arrival_city,
      },
      messages,
    });
  }

  if (action === "poll") {
    const since = typeof b.since === "string" && ISO_RE.test(b.since) ? b.since : null;
    const messages = await getMessages(reference, since);
    return json({ ok: true, messages });
  }

  if (action === "send") {
    const body = String(b.body ?? "").trim();
    if (!body) return json({ ok: false, error: "message vide" }, 400);
    if (body.length > MAX_MSG) {
      return json({ ok: false, error: "message trop long (2000 caractères maximum)." }, 400);
    }
    const recent = await countRecentClient(reference, 15);
    if (recent >= 10) {
      return json({ ok: false, error: "Trop de messages sur ce fil — appelez DEC si c'est urgent." }, 429);
    }
    const inserted = await insertMessage(reference, body);
    if (!inserted) return json({ ok: false, error: "enregistrement impossible — réessayez." }, 502);
    await notifyTeam(devis, body);
    return json({ ok: true, message: inserted });
  }

  // action === "read"
  const ids = Array.isArray(b.ids)
    ? (b.ids as unknown[]).map(String).filter((x) => UUID_RE.test(x)).slice(0, 200)
    : [];
  if (!ids.length) return json({ ok: true, updated: 0 });
  const updated = await markRead(reference, ids);
  return json({ ok: true, updated });
});
