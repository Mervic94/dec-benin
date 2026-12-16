/* ============================================================
   DEC — CONFIGURATION SUPABASE (publique par conception)
   ------------------------------------------------------------
   L'URL et la clé « anon » ne sont PAS des secrets : elles
   apparaissent dans le code de tout site Supabase. La sécurité
   est assurée côté base par les politiques RLS (Row Level
   Security) : un visiteur anonyme ne peut qu'INSÉRER une
   demande de devis ; lecture/modification/suppression sont
   réservées aux comptes staff / admin / super_admin. La
   messagerie client passe par l'Edge Function « suivi-api »
   (v2 : + fnSuivi), qui vérifie la paire référence + téléphone.

   ⚠️ Ne modifiez pas ce fichier sans l'accord du super admin.
   Projet : meuqxorqaolhxaxzbxbt (Supabase, région par défaut)
   Clé vérifiée fonctionnelle le 14/12/2026 (HTTP 200).
   ============================================================ */

window.DEC_SUPABASE = {
  url: "https://meuqxorqaolhxaxzbxbt.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1ldXF4b3JxYW9saHhheHbieGJ0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxNjMzMTksImV4cCI6MjExMjczOTMxOX0.Y5QSFhxgHjl2myqtZhie611033WiEsin-s38sOIFR8Y",
  /* Edge Function de gestion des comptes (panneau « Équipe » du CRM).
     Elle vérifie elle-même que l'appelant est super_admin. */
  fnManageUsers: "functions/v1/manage-users",
  /* Edge Function de messagerie client (espace-client.html) :
     lookup / poll / send / read sur la table devis_messages.
     Sécurité : paire référence + téléphone + limites de débit.
     À déployer avec « Verify JWT » DÉSACTIVÉ. */
  fnSuivi: "functions/v1/suivi-api"
};
