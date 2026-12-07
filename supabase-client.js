(function () {
  const URL = "https://cedjtawsmihozjkllurj.supabase.co";
  const KEY = "sb_publishable_Z_pfAXiKEsiysMcSFrWLSA_7P9oT-Xj";
  const STORAGE_KEY = "sb-cedjtawsmihozjkllurj-auth-token";

  if (!window.tripNestSupabase) {
    window.tripNestSupabase = window.supabase.createClient(URL, KEY, {
      auth: {
        storageKey: STORAGE_KEY,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }
})();
