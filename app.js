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
  langToggle.textContent = lang === "ml" ? "English" : "മലയാളം";
}
langToggle.addEventListener("click", () => setLanguage(currentLang === "en" ? "ml" : "en"));

document.getElementById("searchButton").addEventListener("click", () => {
  const term = document.getElementById("searchText").value.trim().toLowerCase();
  const type = document.getElementById("typeSelect").value;
  let shown = 0;
  document.querySelectorAll(".experience-card").forEach(card => {
    const matchesTerm = !term || (card.dataset.search + " " + card.textContent).toLowerCase().includes(term);
    const matchesType = type === "all" || card.dataset.kind === type;
    const visible = matchesTerm && matchesType;
    card.hidden = !visible;
    if (visible) shown++;
  });
  document.getElementById("noResults").hidden = shown !== 0;
});
document.getElementById("searchText").addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("searchButton").click();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").catch(err => console.error("PWA service worker registration failed:", err));
  });
}
