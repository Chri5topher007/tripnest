// TROYATRUNE frontend configuration
// The publishable key is intended for browser use. Never put a service_role/secret key here.
const SUPABASE_URL = "https://cedjtawsmihozjkllurj.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Z_pfAXiKEsiysMcSFrWLSA_7P9oT-Xj";
const supabaseClient = window.tripNestSupabase;

// Register authentication entry points before the rest of the page initializes.
// Function declarations below are available when a user clicks after page load.
document.addEventListener("click", async event => {
  const target = event.target instanceof Element ? event.target : event.target?.parentElement;
  if (!target) return;
  const loginLink = target.closest("#loginLink");
  if (loginLink) {
    event.preventDefault();
    if (loginLink.dataset.loggedIn === "true") {
      try {
        const { error } = await supabaseClient.auth.signOut();
        if (error) alert(error.message);
        else await refreshAuthButton(null);
      } catch (error) {
        alert(error?.message || "Could not sign out. Please try again.");
      }
    } else {
      openAuth("signin");
    }
    return;
  }
  const organizerStart = target.closest("#organizerStart");
  if (organizerStart) {
    event.preventDefault();
    openAuth("signup", "organizer");
  }
}, true);

let currentLang = "en";
const langToggle = document.getElementById("langToggle");

function setLanguage(lang) {
  currentLang = lang;
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-en][data-ml]").forEach(el => {
    el.textContent = lang === "ml" ? el.dataset.ml : el.dataset.en;
  });
  document.querySelectorAll("[data-en-placeholder][data-ml-placeholder]").forEach(el => {
    el.placeholder = lang === "ml" ? el.dataset.mlPlaceholder : el.dataset.enPlaceholder;
  });
  if (langToggle) langToggle.textContent = lang === "ml" ? "English" : "മലയാളം";
  const modal = document.getElementById("tripnestAuthModal");
  if (modal) updateAuthLanguage();
  if (publicEvents.length) renderPublicEvents();
}
if (langToggle) langToggle.addEventListener("click", () => setLanguage(currentLang === "en" ? "ml" : "en"));

let publicEvents = [];
const searchButton = document.getElementById("searchButton");
let publicCardTimers = [];
function renderPublicEvents() {
  publicCardTimers.forEach(timer => clearInterval(timer));
  publicCardTimers = [];
  const term = document.getElementById("searchText").value.trim().toLowerCase();
  const priceFilter = document.getElementById("typeSelect").value;
  const locationTerm = (document.getElementById("locationText")?.value || "").trim().toLowerCase();
  const filtered = publicEvents.filter(ev => {
    const haystack = [ev.title, ev.description, ev.location, ev.category].join(" ").toLowerCase();
    const matchesTerm = !term || haystack.includes(term);
    const eventLocation = String(ev.location || "").toLocaleLowerCase();
    const locationWords = eventLocation.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const matchesLocation = !locationTerm || eventLocation.includes(locationTerm) || locationWords.some(word => word.startsWith(locationTerm));
    const price = Number(ev.ticket_price || 0);
    const matchesPrice = priceFilter === "all" || (priceFilter === "free" && price === 0) || (priceFilter === "paid" && price > 0);
    return isPublicEventUpcoming(ev) && matchesTerm && matchesLocation && matchesPrice;
  });
  const cards = document.getElementById("sampleCards");
  cards.innerHTML = filtered.map(ev => {
    const title = escapePublicText(ev.title || "Untitled experience");
    const description = escapePublicText(ev.description || "Contact the organizer for more details.");
    const location = escapePublicText(ev.location || "Location not specified");
    const category = escapePublicText(ev.category || "Experience");
    const price = Number(ev.ticket_price || 0);
    const date = formatPublicDate(ev.start_date);
    const galleryPhotos = Array.isArray(ev.media_urls) ? ev.media_urls.filter(item => item && item.type !== "video" && typeof item.url === "string" && item.url.startsWith("http")).map(item => item.url) : [];
    const posterUrls = [...new Set([...(ev.poster_url && ev.poster_url.startsWith("http") ? [ev.poster_url] : []), ...galleryPhotos])];
    const poster = posterUrls.length ? posterUrls.map((url,i) => '<img class="public-event-poster" data-gallery-image="' + i + '" src="' + escapePublicText(url) + '" alt="' + title + '" loading="lazy" style="display:' + (i===0?"block":"none") + '" onerror="this.remove()">').join("") : '<div class="card-image-fallback" aria-hidden="true"><span class="fallback-sun"></span><span class="fallback-hill fallback-hill-back"></span><span class="fallback-hill fallback-hill-front"></span><span class="fallback-caption">TROYATRUNE EXPERIENCES</span></div>';
    const mapLink = ev.latitude != null && ev.longitude != null ? '<a class="public-map-link" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(ev.latitude + "," + ev.longitude) + '" target="_blank" rel="noopener">Directions ↗</a>' : "";
    return '<article class="experience-card"><div class="card-image public-event-image"><span class="tag">' + category + '</span>' + poster + '</div><div class="card-content"><p class="location">' + location + (date ? ' · ' + escapePublicText(date) : '') + '</p><h3>' + title + '</h3><p>' + description + '</p><div class="card-bottom"><b>' + (price > 0 ? '₹' + price.toLocaleString("en-IN") : (currentLang === "ml" ? "സൗജന്യം" : "Free")) + '</b><span>' + (currentLang === "ml" ? "പ്രസിദ്ധീകരിച്ചത്" : "Published") + '</span></div>' + mapLink + '<a class="button primary public-details-link" href="/event.html?id=' + encodeURIComponent(ev.id) + '">' + (currentLang === "ml" ? "വിശദാംശങ്ങൾ കാണുക" : "View details") + '</a></div></article>';
  }).join("");
  cards.querySelectorAll(".public-event-image").forEach(imageBox => {
    const slides = [...imageBox.querySelectorAll("[data-gallery-image]")];
    if (slides.length > 1) {
      let active = 0;
      const timer = window.setInterval(() => {
        if (!imageBox.isConnected) { window.clearInterval(timer); return; }
        slides[active].style.display = "none";
        active = (active + 1) % slides.length;
        slides[active].style.display = "block";
      }, 3000);
      publicCardTimers.push(timer);
    }
  });
  document.getElementById("noResults").hidden = filtered.length !== 0;
  if (!filtered.length && !publicEvents.length) cards.innerHTML = '<p class="notice">' + (currentLang === "ml" ? "ഇപ്പോൾ പ്രസിദ്ധീകരിച്ച യാത്രകളോ പരിപാടികളോ ഇല്ല." : "No trips or events have been published yet.") + '</p>';
}
function isPublicEventUpcoming(ev) { const value=ev.end_date||ev.start_date; if(!value)return true; const raw=String(value).trim(); const m=raw.match(/^(\d{4})-(\d{2})-(\d{2})/); let day; if(m){day=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));}else{day=new Date(raw);if(Number.isNaN(day.getTime()))return true;} day.setHours(0,0,0,0); const today=new Date(); today.setHours(0,0,0,0); return day>=today;}\nfunction formatPublicDate(value) { if (!value) return ""; const raw=String(value).trim(); const match=raw.match(/^(\d{4})-(\d{2})-(\d{2})/); if(match){ const y=Number(match[1]),m=Number(match[2]),d=Number(match[3]); const check=new Date(Date.UTC(y,m-1,d)); if(check.getUTCFullYear()!==y||check.getUTCMonth()!==m-1||check.getUTCDate()!==d)return ""; return new Date(y,m-1,d).toLocaleDateString(currentLang==="ml"?"ml-IN":"en-IN",{day:"numeric",month:"long",year:"numeric"}); } const parsed=new Date(raw); return Number.isNaN(parsed.getTime())?"":parsed.toLocaleDateString(currentLang==="ml"?"ml-IN":"en-IN",{day:"numeric",month:"long",year:"numeric"});}
function escapePublicText(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
async function loadPublicEvents() {
  const cards = document.getElementById("sampleCards");
  try {
    const { data, error } = await supabaseClient.from("events").select("id,title,description,category,location,start_date,end_date,ticket_price,capacity,poster_url,status,latitude,longitude,media_urls").eq("status", "published").order("created_at", { ascending: false });
    if (error) throw error;
    publicEvents = data || [];
    updateHomeLocationSuggestions([]);
    renderPublicEvents();
  } catch (error) {
    cards.innerHTML = '<p class="notice">' + (currentLang === "ml" ? "യാത്രകൾ ലോഡ് ചെയ്യാനായില്ല: " : "Could not load published experiences: ") + escapePublicText(error.message) + '</p>';
  }
}
if (searchButton) searchButton.addEventListener("click", renderPublicEvents);
const searchText = document.getElementById("searchText");
if (searchText) searchText.addEventListener("keydown", e => {
  if (e.key === "Enter") renderPublicEvents();
});
const locationText = document.getElementById("locationText");
const locationSuggestions = document.getElementById("locationSuggestions");
function updateHomeLocationSuggestions() {
  if (!locationSuggestions) return;
  const query = (locationText?.value || "").trim().toLocaleLowerCase();
  const values = [...new Set(publicEvents.map(x => String(x.location || "").trim()).filter(Boolean))]
    .filter(value => {
      if (!query) return true;
      const normalized = value.toLocaleLowerCase();
      const words = normalized.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      return normalized.includes(query) || words.some(word => word.startsWith(query));
    })
    .slice(0, 12);
  locationSuggestions.innerHTML = values.map(value => '<option value="' + escapePublicText(value) + '"></option>').join("");
}
if (locationText) {
  locationText.addEventListener("input", () => {
    updateHomeLocationSuggestions();
    renderPublicEvents();
  });
  locationText.addEventListener("change", renderPublicEvents);
  locationText.addEventListener("keydown", e => { if (e.key === "Enter") renderPublicEvents(); });
}

document.getElementById("typeSelect").addEventListener("change", renderPublicEvents);
loadPublicEvents();

// Authentication interface is created here to keep the original homepage layout intact.
const authCopy = {
  en: {
    signIn: "Sign in", signUp: "Create account", organizer: "Organizer registration",
    name: "Full name", email: "Email address", password: "Password",
    org: "Organizer / group name", login: "Sign in", create: "Create account",
    createOrg: "Register as organizer", forgot: "Forgot password?",
    back: "Back to sign in", close: "Close", logout: "Sign out",
    switchSignup: "New to TROYATRUNE? Create an account", switchLogin: "Already have an account? Sign in",
    sendReset: "Send reset email", resetSent: "If the email is registered, a password reset link will be sent.",
    checkEmail: "Please check your email and click the confirmation link before signing in.",
    signedIn: "You are signed in.", required: "Please fill in all required fields.",
    error: "Something went wrong. Please try again.", organizerDone: "Organizer profile connected to your account.",
    account: "Account", customer: "Customer account", orgChoice: "Organizer account",
    loading: "Please wait...", passwordHint: "At least 6 characters"
  },
  ml: {
    signIn: "സൈൻ ഇൻ", signUp: "അക്കൗണ്ട് സൃഷ്ടിക്കുക", organizer: "ഓർഗനൈസർ രജിസ്ട്രേഷൻ",
    name: "പൂർണ്ണ പേര്", email: "ഇമെയിൽ വിലാസം", password: "പാസ്‌വേഡ്",
    org: "ഓർഗനൈസർ / ഗ്രൂപ്പിന്റെ പേര്", login: "സൈൻ ഇൻ", create: "അക്കൗണ്ട് സൃഷ്ടിക്കുക",
    createOrg: "ഓർഗനൈസറായി രജിസ്റ്റർ ചെയ്യുക", forgot: "പാസ്‌വേഡ് മറന്നോ?",
    back: "സൈൻ ഇൻ പേജിലേക്ക് മടങ്ങുക", close: "അടയ്ക്കുക", logout: "സൈൻ ഔട്ട്",
    switchSignup: "TROYATRUNE-ൽ പുതുതാണോ? അക്കൗണ്ട് സൃഷ്ടിക്കൂ", switchLogin: "അക്കൗണ്ട് ഉണ്ടോ? സൈൻ ഇൻ ചെയ്യൂ",
    sendReset: "റീസെറ്റ് ഇമെയിൽ അയക്കുക", resetSent: "ഇമെയിൽ രജിസ്റ്റർ ചെയ്തിട്ടുണ്ടെങ്കിൽ പാസ്‌വേഡ് റീസെറ്റ് ലിങ്ക് അയക്കും.",
    checkEmail: "ഇമെയിൽ പരിശോധിച്ച് സ്ഥിരീകരണ ലിങ്കിൽ ക്ലിക്ക് ചെയ്തശേഷം സൈൻ ഇൻ ചെയ്യുക.",
    signedIn: "നിങ്ങൾ സൈൻ ഇൻ ചെയ്തു.", required: "ആവശ്യമായ എല്ലാ വിവരങ്ങളും നൽകുക.",
    error: "ഒരു പ്രശ്നമുണ്ടായി. വീണ്ടും ശ്രമിക്കുക.", organizerDone: "ഓർഗനൈസർ പ്രൊഫൈൽ നിങ്ങളുടെ അക്കൗണ്ടുമായി ബന്ധിപ്പിച്ചു.",
    account: "അക്കൗണ്ട്", customer: "കസ്റ്റമർ അക്കൗണ്ട്", orgChoice: "ഓർഗനൈസർ അക്കൗണ്ട്",
    loading: "ദയവായി കാത്തിരിക്കുക...", passwordHint: "കുറഞ്ഞത് 6 അക്ഷരങ്ങൾ"
  }
};
let authMode = "signin";
let authAccountType = "customer";

function t(key) { return authCopy[currentLang][key] || authCopy.en[key] || key; }

function createAuthModal() {
  if (document.getElementById("tripnestAuthModal")) return;
  const modal = document.createElement("div");
  modal.id = "tripnestAuthModal";
  modal.className = "tn-modal";
  modal.hidden = true;
  modal.innerHTML = `
    <div class="tn-modal-backdrop" data-close="true"></div>
    <section class="tn-auth-box" role="dialog" aria-modal="true" aria-labelledby="tnAuthTitle">
      <button class="tn-close" id="tnCloseAuth" type="button" aria-label="Close">×</button>
      <div class="tn-auth-brand"><span class="brand-mark">T</span><strong>TROYATRUNE</strong></div>
      <h2 id="tnAuthTitle"></h2>
      <p class="tn-auth-intro" id="tnAuthIntro"></p>
      <form id="tnAuthForm">
        <div class="tn-field" id="tnNameWrap"><label for="tnName"></label><input id="tnName" autocomplete="name"></div>
        <div class="tn-field" id="tnOrgWrap"><label for="tnOrg"></label><input id="tnOrg" autocomplete="organization"></div>
        <div class="tn-field"><label for="tnEmail"></label><input id="tnEmail" type="email" autocomplete="email" required></div>
        <div class="tn-field" id="tnPasswordWrap"><label for="tnPassword"></label><input id="tnPassword" type="password" autocomplete="current-password" minlength="6"><small id="tnPasswordHint"></small></div>
        <p class="tn-message" id="tnAuthMessage" role="status" aria-live="polite"></p>
        <button class="button primary tn-submit" id="tnAuthSubmit" type="submit"></button>
      </form>
      <div class="tn-auth-links">
        <button type="button" class="tn-text-button" id="tnForgot"></button>
        <button type="button" class="tn-text-button" id="tnSwitch"></button>
      </div>
    </section>`;
  document.body.appendChild(modal);
  modal.addEventListener("click", e => {
    if (e.target.dataset.close === "true" || e.target.id === "tnCloseAuth") closeAuth();
  });
  document.getElementById("tnAuthForm").addEventListener("submit", handleAuthSubmit);
  document.getElementById("tnForgot").addEventListener("click", () => { authMode = "forgot"; renderAuth(); });
  document.getElementById("tnSwitch").addEventListener("click", () => {
    authMode = authMode === "signin" ? "signup" : "signin";
    authAccountType = "customer";
    renderAuth();
  });
  updateAuthLanguage();
}

function updateAuthLanguage() {
  if (!document.getElementById("tripnestAuthModal")) return;
  renderAuth();
}

function renderAuth() {
  const title = document.getElementById("tnAuthTitle");
  if (!title) return;
  const isSignup = authMode === "signup";
  const isForgot = authMode === "forgot";
  title.textContent = isForgot ? t("forgot") : authMode === "signin" ? t("signIn") : (authAccountType === "organizer" ? t("organizer") : t("signUp"));
  document.getElementById("tnAuthIntro").textContent = authMode === "signin" ? t("account") : "";
  document.getElementById("tnNameWrap").hidden = !isSignup;
  document.getElementById("tnOrgWrap").hidden = !(isSignup && authAccountType === "organizer");
  document.getElementById("tnPasswordWrap").hidden = isForgot;
  document.getElementById("tnNameWrap").querySelector("label").textContent = t("name");
  document.getElementById("tnOrgWrap").querySelector("label").textContent = t("org");
  const fields = document.querySelectorAll("#tripnestAuthModal .tn-field");
  fields[2].querySelector("label").textContent = t("email");
  fields[3].querySelector("label").textContent = t("password");
  document.getElementById("tnPasswordHint").textContent = t("passwordHint");
  document.getElementById("tnPassword").autocomplete = authMode === "signin" ? "current-password" : "new-password";
  document.getElementById("tnAuthSubmit").textContent = isForgot ? t("sendReset") : authMode === "signin" ? t("login") : authAccountType === "organizer" ? t("createOrg") : t("create");
  document.getElementById("tnForgot").hidden = authMode !== "signin";
  document.getElementById("tnForgot").textContent = t("forgot");
  document.getElementById("tnSwitch").hidden = isForgot;
  document.getElementById("tnSwitch").textContent = authMode === "signin" ? t("switchSignup") : t("switchLogin");
  document.getElementById("tnCloseAuth").setAttribute("aria-label", t("close"));
  document.getElementById("tnAuthMessage").textContent = "";
}

function openAuth(mode = "signin", accountType = "customer") {
  createAuthModal();
  authMode = mode;
  authAccountType = accountType;
  renderAuth();
  document.getElementById("tripnestAuthModal").hidden = false;
  document.body.classList.add("tn-modal-open");
}
function closeAuth() {
  const modal = document.getElementById("tripnestAuthModal");
  if (modal) modal.hidden = true;
  document.body.classList.remove("tn-modal-open");
}
function showAuthMessage(message, isError = false) {
  const el = document.getElementById("tnAuthMessage");
  el.textContent = message;
  el.classList.toggle("error", isError);
}
function setAuthBusy(busy) {
  const button = document.getElementById("tnAuthSubmit");
  button.disabled = busy;
  if (busy) button.textContent = t("loading");
  else renderAuth();
}

async function ensureOrganizerProfile(user) {
  const metadata = user.user_metadata || {};
  if (metadata.account_type !== "organizer") return;
  const { data: existing, error: readError } = await supabaseClient
    .from("organizers").select("user_id").eq("user_id", user.id).maybeSingle();
  if (readError) throw readError;
  if (!existing) {
    const { error } = await supabaseClient.from("organizers").insert({
      user_id: user.id,
      organization_name: metadata.organization_name || metadata.full_name || "TROYATRUNE Organizer",
      description: "",
      verification_status: "pending"
    });
    if (error) throw error;
  }
}

async function tripNestIsOrganizer(user) {
  if (!user) return false;
  const { data, error } = await supabaseClient
    .from("organizers").select("id").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  return !!data;
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const email = document.getElementById("tnEmail").value.trim();
  const password = document.getElementById("tnPassword").value;
  const name = document.getElementById("tnName").value.trim();
  const orgName = document.getElementById("tnOrg").value.trim();
  const button = document.getElementById("tnAuthSubmit");
  button.disabled = true;
  const oldText = button.textContent;
  button.textContent = t("loading");
  try {
    if (!email) throw new Error(t("required"));
    if (authMode === "forgot") {
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin
      });
      if (error) throw error;
      showAuthMessage(t("resetSent"));
      return;
    }
    if (!password || password.length < 6) throw new Error(t("required"));
    if (authMode === "signup") {
      if (!name || (authAccountType === "organizer" && !orgName)) throw new Error(t("required"));
      const metadata = {
        full_name: name,
        account_type: authAccountType,
        organization_name: authAccountType === "organizer" ? orgName : null
      };
      const { data, error } = await supabaseClient.auth.signUp({
        email, password, options: { data: metadata }
      });
      if (error) throw error;
      if (data.session && data.user) {
        if (authAccountType === "organizer") await ensureOrganizerProfile(data.user);
        showAuthMessage(t("signedIn"));
        await refreshAuthButton(data.user);
        const isOrganizer = await tripNestIsOrganizer(data.user);
        if (isOrganizer) {
          window.location.replace("/organizer.html");
          return;
        }
        window.setTimeout(closeAuth, 900);
      } else {
        showAuthMessage(t("checkEmail"));
      }
    } else {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (data.user) {
        await ensureOrganizerProfile(data.user);
        const isOrganizer = await tripNestIsOrganizer(data.user);
        showAuthMessage(t("signedIn"));
        await refreshAuthButton(data.user);
        if (isOrganizer) {
          window.location.replace("/organizer.html");
          return;
        }
        window.setTimeout(closeAuth, 900);
      }
    }
  } catch (error) {
    showAuthMessage(error.message || t("error"), true);
  } finally {
    button.disabled = false;
    if (document.getElementById("tnAuthSubmit")) document.getElementById("tnAuthSubmit").textContent = oldText;
  }
}

async function refreshAuthButton(user) {
  const link = document.getElementById("loginLink");
  if (!link) return;
  if (user) {
    link.textContent = t("logout");
    link.dataset.loggedIn = "true";
    link.href = "#signout";
  } else {
    link.textContent = currentLang === "ml" ? "സൈൻ ഇൻ" : "Sign in";
    link.dataset.loggedIn = "false";
    link.href = "#signin";
  }
}


supabaseClient.auth.getSession().then(async ({ data, error }) => {
  if (error) {
    console.error("TROYATRUNE session check failed:", error);
    return;
  }
  const user = data.session ? data.session.user : null;
  await refreshAuthButton(user);
  // Also route organizers who arrive with an existing session (for example,
  // after confirming their email) to the dashboard.
  if (user) {
    try {
      if (await tripNestIsOrganizer(user)) window.location.replace("/organizer.html");
    } catch (roleError) {
      console.error("TROYATRUNE account role check failed:", roleError);
    }
  }
});
supabaseClient.auth.onAuthStateChange((_event, session) => {
  refreshAuthButton(session ? session.user : null);
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js?v=13").catch(err => console.error("PWA service worker registration failed:", err));
  });
}
