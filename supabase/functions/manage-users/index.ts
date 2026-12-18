// ============================================================================
// DEC — Edge Function « manage-users »
// ----------------------------------------------------------------------------
// Gestion de l'équipe DEC par les SUPER ADMINS uniquement (comptes fondateurs).
// Appelée par le panneau « Équipe » de crm.html avec le jeton de session du
// super admin connecté ; elle VÉRIFIE elle-même le rôle avant toute action.
//
// Actions (POST, corps JSON { action: ... }) :
//   list         → liste des comptes (auth + profils fusionnés)
//   create_user  → { email, password, full_name, role: 'admin'|'staff' }
//                  (compte actif immédiatement avec le mot de passe fourni)
//   invite_user  → { email, full_name, role: 'admin'|'staff' }
//                  (invitation Supabase : la personne ouvre le lien reçu par
//                   e-mail et CHOISIT elle-même son mot de passe à la première
//                   connexion — page /reinitialiser.html du site)
//   set_role     → { user_id, role: 'admin'|'staff' }
//   set_password → { user_id, password }
//   delete_user  → { user_id }
//
// PROTECTIONS (super admin = contrôle total des AUTRES profils, jamais des
// siens ni des autres super admins — sécurité fonctionnelle) :
//   · l'appelant doit être super_admin (sinon 403) ;
//   · impossible de créer/promouvoir un super_admin via l'API ;
//   · impossible de modifier, réinitialiser ou supprimer un super_admin ;
//   · impossible de supprimer son propre compte ;
//   · mot de passe 8 caractères minimum.
//
// Déploiement : Supabase → Edge Functions → « manage-users » → coller ce
// fichier → Deploy. (Obligatoire après toute mise à jour de ce fichier.)
// Secrets : aucun nécessaire (SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY
// sont injectés automatiquement). Optionnel : DEC_SITE_URL pour choisir le
// domaine des liens d'invitation (défaut : https://decbenin.vercel.app).
// ⚠️ Le lien d'invitation pointe vers /reinitialiser.html : cette URL doit
//    être autorisée dans Authentication → URL Configuration → Redirect URLs.
// ============================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SITE_URL = (Deno.env.get("DEC_SITE_URL") ?? "https://decbenin.vercel.app").replace(/\/+$/, "");

const ROLES_GERABLES = ["admin", "staff"] as const;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

function ko(message: string, status = 400) {
  return json({ ok: false, error: message }, status);
}

function motDePasseValide(p: unknown): p is string {
  return typeof p === "string" && p.length >= 8 && p.length <= 72;
}

function emailValide(e: unknown): e is string {
  return typeof e === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return ko("méthode interdite", 405);

  // ---- 1. Qui appelle ? (jeton de session du super admin) ----
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return ko("session absente", 401);

  const userClient = createClient(SUPABASE_URL, ANON_KEY || SERVICE_ROLE, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) return ko("session invalide", 401);
  const callerId = userData.user.id;

  // ---- 2. Le compte appelant est-il super admin ? ----
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerProfile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", callerId)
    .single();
  if (callerProfile?.role !== "super_admin") {
    return ko("réservé aux super admins DEC", 403);
  }

  // ---- 3. Action ----
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return ko("corps JSON invalide");
  }
  const action = String(body.action ?? "");

  try {
    switch (action) {
      /* ------------------------------------------------------------------ */
      case "list": {
        const { data: usersRes, error: listErr } =
          await admin.auth.admin.listUsers({ page: 1, perPage: 500 });
        if (listErr) return ko("lecture des comptes : " + listErr.message, 500);
        const { data: profs } = await admin
          .from("profiles")
          .select("id, role, full_name");
        const parId = new Map<string, { role: string; full_name: string }>();
        (profs ?? []).forEach((p: { id: string; role: string; full_name: string }) =>
          parId.set(p.id, { role: p.role, full_name: p.full_name })
        );
        const membres = (usersRes?.users ?? []).map((u) => {
          const p = parId.get(u.id);
          return {
            id: u.id,
            email: u.email ?? "",
            full_name: p?.full_name ?? u.user_metadata?.full_name ?? "",
            role: p?.role ?? "?",
            created_at: u.created_at ?? null,
            last_sign_in_at: u.last_sign_in_at ?? null,
          };
        });
        return json({ ok: true, membres });
      }

      /* ------------------------------------------------------------------ */
      case "create_user": {
        const email = emailValide(body.email) ? String(body.email).trim().toLowerCase() : null;
        const password = body.password;
        const role = String(body.role ?? "");
        const fullName = String(body.full_name ?? "").trim().slice(0, 80);
        if (!email) return ko("adresse e-mail invalide");
        if (!motDePasseValide(password)) return ko("mot de passe : 8 caractères minimum");
        if (!(ROLES_GERABLES as readonly string[]).includes(role)) {
          return ko("rôle invalide — choisissez admin ou staff");
        }
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName || email },
        });
        if (createErr) {
          const msg = /already|exists|déjà/i.test(createErr.message)
            ? "un compte existe déjà avec cette adresse"
            : createErr.message;
          return ko("création impossible : " + msg, 409);
        }
        const id = created?.user?.id;
        if (!id) return ko("création sans identifiant retourné", 500);
        const { error: profErr } = await admin
          .from("profiles")
          .upsert(
            { id, full_name: fullName || email, role },
            { onConflict: "id" }
          );
        if (profErr) return ko("compte créé mais profil non assigné : " + profErr.message, 500);
        return json({ ok: true, id, email, role });
      }

      /* ------------------------------------------------------------------ */
      case "invite_user": {
        const email = emailValide(body.email) ? String(body.email).trim().toLowerCase() : null;
        const role = String(body.role ?? "");
        const fullName = String(body.full_name ?? "").trim().slice(0, 80);
        if (!email) return ko("adresse e-mail invalide");
        if (!(ROLES_GERABLES as readonly string[]).includes(role)) {
          return ko("rôle invalide — choisissez admin ou staff");
        }
        const { data: invited, error: invErr } = await admin.auth.admin.inviteUserByEmail(
          email,
          { redirectTo: SITE_URL + "/reinitialiser.html" }
        );
        if (invErr) {
          const msg = /already|exists|déjà/i.test(invErr.message)
            ? "un compte existe déjà avec cette adresse"
            : invErr.message;
          return ko("invitation impossible : " + msg, 409);
        }
        const id = invited?.user?.id;
        if (!id) return ko("invitation envoyée sans identifiant retourné", 500);
        const { error: profErr } = await admin
          .from("profiles")
          .upsert(
            { id, full_name: fullName || email, role },
            { onConflict: "id" }
          );
        if (profErr) return ko("invitation envoyée mais profil non assigné : " + profErr.message, 500);
        return json({ ok: true, id, email, role, invited: true });
      }

      /* ------------------------------------------------------------------ */
      case "set_role": {
        const userId = String(body.user_id ?? "");
        const role = String(body.role ?? "");
        if (!(ROLES_GERABLES as readonly string[]).includes(role)) {
          return ko("rôle invalide — seul admin ou staff est attribuable ici");
        }
        if (userId === callerId) return ko("un super admin ne peut pas modifier son propre rôle ici");
        const { data: target } = await admin
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .single();
        if (!target) return ko("profil introuvable", 404);
        if (target.role === "super_admin") {
          return ko("un compte super admin est protégé — gestion impossible via le CRM", 403);
        }
        const { error: upErr } = await admin
          .from("profiles")
          .update({ role })
          .eq("id", userId);
        if (upErr) return ko("changement de rôle refusé : " + upErr.message, 500);
        return json({ ok: true, user_id: userId, role });
      }

      /* ------------------------------------------------------------------ */
      case "set_password": {
        const userId = String(body.user_id ?? "");
        const password = body.password;
        if (!motDePasseValide(password)) return ko("mot de passe : 8 caractères minimum");
        const { data: target } = await admin
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .single();
        if (target?.role === "super_admin") {
          return ko("mot de passe d'un super admin : passez par le dashboard Supabase", 403);
        }
        const { error: upErr } = await admin.auth.admin.updateUserById(userId, {
          password,
        });
        if (upErr) return ko("réinitialisation refusée : " + upErr.message, 500);
        return json({ ok: true, user_id: userId });
      }

      /* ------------------------------------------------------------------ */
      case "delete_user": {
        const userId = String(body.user_id ?? "");
        if (!userId) return ko("user_id manquant");
        if (userId === callerId) return ko("impossible de supprimer votre propre compte");
        const { data: target } = await admin
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .single();
        if (target?.role === "super_admin") {
          return ko("un compte super admin est protégé — suppression impossible via le CRM", 403);
        }
        await admin.from("profiles").delete().eq("id", userId);
        const { error: delErr } = await admin.auth.admin.deleteUser(userId);
        if (delErr) return ko("suppression refusée : " + delErr.message, 500);
        return json({ ok: true, user_id: userId });
      }

      /* ------------------------------------------------------------------ */
      default:
        return ko("action inconnue : " + action);
    }
  } catch (err) {
    return ko("erreur serveur : " + (err instanceof Error ? err.message : "inconnue"), 500);
  }
});
