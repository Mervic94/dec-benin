// ============================================================================
// DEC — Edge Function « devis-notify »
// ----------------------------------------------------------------------------
// Déclenchée par un Database Webhook à chaque INSERT dans quote_requests.
// Envoie un e-mail récapitulatif à demenagementexpresscotonou@gmail.com
// via l'API Resend, avec :
//   · Nom du client            · Téléphone (cliquable)
//   · Trajet Départ → Arrivée  · Montant estimé
//   · Lien direct vers la discussion WhatsApp du client (wa.me, E.164)
//   · Référence du devis + rappel du contenu (volume, service, inventaire)
//
// Déploiement (une fois) :
//   1) Supabase → Edge Functions → Create a new function → « devis-notify »
//      (éditeur web : coller ce fichier)  — ou CLI :
//      npx supabase functions deploy devis-notify --project-ref meuqxorqaolhxaxzbxbt
//   2) Secrets : RESEND_API_KEY (re_xxx), WEBHOOK_SECRET (phrase aléatoire),
//      DEC_EMAIL (optionnel), RESEND_FROM (optionnel)
//   3) Database → Webhooks → New webhook :
//      Table : quote_requests · Événement : INSERT · Méthode : POST
//      URL   : https://meuqxorqaolhxaxzbxbt.supabase.co/functions/v1/devis-notify
//      En-tête : x-webhook-secret = <même valeur que le secret ci-dessus>
// ============================================================================

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") ?? "";
const DEC_EMAIL = Deno.env.get("DEC_EMAIL") ?? "demenagementexpresscotonou@gmail.com";
// En mode test Resend (« onboarding@resend.dev »), l'e-mail n'arrive que sur
// l'adresse du compte Resend. Créez le compte Resend AVEC le Gmail de DEC,
// puis vérifiez un domaine (ex. dec-bj.com) pour envoyer librement.
const RESEND_FROM = Deno.env.get("RESEND_FROM") ?? "DEC Notifications <onboarding@resend.dev>";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("method not allowed", { status: 405 });
  }
  if (WEBHOOK_SECRET && req.headers.get("x-webhook-secret") !== WEBHOOK_SECRET) {
    return new Response("unauthorized", { status: 401 });
  }
  if (!RESEND_API_KEY) {
    return new Response("RESEND_API_KEY manquant", { status: 500 });
  }

  let row: Record<string, unknown>;
  try {
    const payload = await req.json();
    // Database Webhook Supabase : { type: "INSERT", table: "...", record: {...} }
    row = payload?.record ?? payload;
  } catch {
    return new Response("payload invalide", { status: 400 });
  }

  // ---- Normalisation du téléphone → wa.me (E.164 simplifié Bénin +229) ----
  const digits = String(row.phone ?? "").replace(/\D/g, "");
  let waDigits = digits;
  if (waDigits.startsWith("00")) waDigits = waDigits.slice(2);
  if (waDigits.startsWith("229") === false) {
    // 01/65xxxxxxxx (local 10 chiffres) ou 8/9 chiffres → préfixer +229
    waDigits = "229" + waDigits.replace(/^0+/, "");
  }
  const waLink = `https://wa.me/${waDigits}`;
  const telLink = `tel:+${waDigits}`;

  const fmt = new Intl.NumberFormat("fr-FR").format(Number(row.estimated_price ?? 0));
  const trajet = `${row.departure_city ?? "—"} → ${row.arrival_city ?? "—"}`;
  const det = (row.details ?? {}) as Record<string, unknown>;
  const inventaire = Array.isArray(det.inventaire)
    ? (det.inventaire as Array<{ qty: number; fr?: string; en?: string }>)
        .map((i) => `${i.qty}× ${i.fr ?? i.en ?? "article"}`)
        .join(", ")
    : "—";
  const options = Array.isArray(det.options) ? (det.options as string[]).join(", ") : "aucune";
  const service = String(det.service ?? row.service_type ?? "—");
  const vol = row.estimated_volume ? `${row.estimated_volume} m³` : String(det.vol ?? "—");
  const dateV = det.dateWanted ? ` — souhaitée le ${det.dateWanted}${det.slot ? ` (${det.slot})` : ""}` : "";

  const subject = `Nouveau devis ${row.reference ?? ""} — ${row.client_name ?? "Client"} — ${fmt} FCFA`;

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:auto;color:#1f2430">
    <div style="background:#6e1423;color:#fff;padding:18px 24px;border-radius:8px 8px 0 0">
      <h2 style="margin:0;font-size:18px">DEC — Nouvelle demande de devis</h2>
    </div>
    <div style="border:1px solid #e5e7eb;border-top:0;padding:24px;border-radius:0 0 8px 8px">
      <p style="font-size:15px;margin:0 0 16px"><b>Référence :</b> ${row.reference ?? "—"}</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:6px 0;color:#6b7280">Client</td><td><b>${row.client_name ?? "—"}</b></td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Téléphone</td>
            <td><a href="${telLink}" style="color:#6e1423">${row.phone ?? "—"}</a>
            &nbsp;·&nbsp; <a href="${waLink}" style="color:#128c7e">💬 WhatsApp direct</a></td></tr>
        ${row.email ? `<tr><td style="padding:6px 0;color:#6b7280">E-mail</td><td><a href="mailto:${row.email}">${row.email}</a></td></tr>` : ""}
        <tr><td style="padding:6px 0;color:#6b7280">Trajet</td><td><b>${trajet}</b>${dateV}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Montant estimé</td><td><b>${fmt} FCFA</b></td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Service / volume</td><td>${service} · ${vol}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Options</td><td>${options}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Inventaire</td><td style="line-height:1.5">${inventaire}</td></tr>
      </table>
      <p style="margin:20px 0 0">
        <a href="${waLink}" style="background:#128c7e;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;font-size:14px">Répondre sur WhatsApp</a>
        &nbsp;
        <a href="https://decbenin.vercel.app/crm.html" style="background:#6e1423;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;font-size:14px">Ouvrir le CRM</a>
      </p>
      <p style="color:#9ca3af;font-size:12px;margin-top:20px">
        E-mail automatique — déclenché par l'insertion n° ${row.id ?? "?"} dans quote_requests.
      </p>
    </div>
  </div>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: RESEND_FROM, to: [DEC_EMAIL], subject, html }),
  });

  if (!res.ok) {
    const detail = await res.text();
    return new Response(`Resend : ${detail}`, { status: 502 });
  }
  return new Response(JSON.stringify({ sent: true, ref: row.reference ?? null }), {
    headers: { "Content-Type": "application/json" },
  });
});
