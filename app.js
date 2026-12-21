const I18N = {
  es: {
    "app.tagline": "App móvil para convertir cada visita a obra en un informe impecable.",
    "common.back": "← Volver",
    "common.cancel": "Cancelar",
    "common.create": "Crear",
    "common.delete": "Borrar",
    "common.confirm_delete_visit": "¿Borrar esta visita y todos sus puntos?",
    "common.confirm_delete_item": "¿Borrar este punto de revisión?",
    "home.title": "Mis Visitas",
    "home.new_visit": "+ Nueva visita",
    "home.empty": "Todavía no hay visitas. Crea la primera para empezar.",
    "visit.project_name": "Obra / Proyecto",
    "visit.inspector": "Técnico responsable",
    "visit.date": "Fecha",
    "visit.items_title": "Puntos revisados",
    "visit.add_item": "+ Añadir punto",
    "visit.empty_items": "Sin puntos registrados aún.",
    "visit.verify_close": "Verificar y generar informe",
    "item.title": "Nuevo punto de revisión",
    "item.point_name": "Concepto o zona revisada",
    "item.status": "Estado",
    "item.status_ok": "OK",
    "item.status_issue": "Incidencia",
    "item.status_pending": "Pendiente",
    "item.status_na": "N/A",
    "item.notes": "Notas / Observaciones",
    "item.voice": "Dictar voz",
    "item.voice_listening": "Escuchando...",
    "item.voice_unsupported": "Dictado no disponible en este navegador",
    "item.add_photo": "Foto de evidencia",
    "item.save": "Guardar punto",
    "report.report_lang": "Idioma del PDF:",
    "report.download_pdf": "Imprimir / Guardar PDF",
    "report.signature": "Firma en pantalla (técnico / conformidad)",
    "report.clear_sig": "Borrar firma",
    "report.heading": "Informe de Visita de Obra",
    "report.summary": "Resumen de hallazgos",
    "report.evidences": "Detalle y evidencias",
    "report.signed": "Firmado"
  },
  en: {
    "app.tagline": "Mobile app to turn every construction site visit into a polished report.",
    "common.back": "← Back",
    "common.cancel": "Cancel",
    "common.create": "Create",
    "common.delete": "Delete",
    "common.confirm_delete_visit": "Delete this visit and all its items?",
    "common.confirm_delete_item": "Delete this inspection item?",
    "home.title": "My Visits",
    "home.new_visit": "+ New visit",
    "home.empty": "No visits yet. Create your first one to get started.",
    "visit.project_name": "Site / Project",
    "visit.inspector": "Inspector",
    "visit.date": "Date",
    "visit.items_title": "Reviewed items",
    "visit.add_item": "+ Add item",
    "visit.empty_items": "No items recorded yet.",
    "visit.verify_close": "Verify & generate report",
    "item.title": "New inspection item",
    "item.point_name": "Area or item reviewed",
    "item.status": "Status",
    "item.status_ok": "OK",
    "item.status_issue": "Issue",
    "item.status_pending": "Pending",
    "item.status_na": "N/A",
    "item.notes": "Notes / Observations",
    "item.voice": "Voice note",
    "item.voice_listening": "Listening...",
    "item.voice_unsupported": "Voice dictation not supported in this browser",
    "item.add_photo": "Evidence photo",
    "item.save": "Save item",
    "report.report_lang": "PDF language:",
    "report.download_pdf": "Print / Save PDF",
    "report.signature": "On-screen signature (inspector / sign-off)",
    "report.clear_sig": "Clear signature",
    "report.heading": "Site Visit Report",
    "report.summary": "Summary of findings",
    "report.evidences": "Details & evidence",
    "report.signed": "Signed"
  }
};

function loadVisitsFromStorage() {
  try {
    const raw = localStorage.getItem("roviac_visits");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

let currentLang = localStorage.getItem("roviac_lang") || "es";
let visits = loadVisitsFromStorage();
let activeVisitId = null;
let pendingPhotoDataUrl = "";
let deferredInstallPrompt = null;
let recognition = null;
let isListening = false;
let isDrawing = false;

function getBrandLogoSrc(lang = currentLang) {
  return String(lang || "es").toLowerCase().startsWith("en")
    ? "./roviac-largo-en.png"
    : "./roviac-largo-es.png";
}

function updateBrandLogo(lang = currentLang) {
  const logo = document.getElementById("app-brand-logo");
  if (!logo) return;
  const isEn = String(lang || "es").toLowerCase().startsWith("en");
  logo.src = getBrandLogoSrc(lang);
  logo.alt = isEn
    ? "ROVIAC - Records, Observations, Visits, Inspections, Actions, Control"
    : "ROVIAC - Registro, Observaciones, Visitas, Inspecciones, Acciones, Control";
}

function initPWA() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById("btn-install");
    if (btn) btn.classList.remove("hidden");
  });
}

async function installApp() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  const btn = document.getElementById("btn-install");
  if (btn) btn.classList.add("hidden");
}

function t(key, lang = currentLang) {
  return (I18N[lang] && I18N[lang][key]) || key;
}

function setLanguage(lang) {
  currentLang = lang === "en" ? "en" : "es";
  localStorage.setItem("roviac_lang", currentLang);
  document.documentElement.lang = currentLang;

  const btnEs = document.getElementById("btn-es");
  const btnEn = document.getElementById("btn-en");
  if (btnEs) btnEs.classList.toggle("active", currentLang === "es");
  if (btnEn) btnEn.classList.toggle("active", currentLang === "en");

  const reportLangSelect = document.getElementById("report-lang-select");
  if (reportLangSelect) reportLangSelect.value = currentLang;

  updateBrandLogo(currentLang);
  applyTranslations();
  renderHome();
  if (activeVisitId) renderVisit();
  const reportView = document.getElementById("view-report");
  if (reportView && reportView.classList.contains("active")) renderReport();
}

function applyTranslations() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.getAttribute("data-i18n"));
  });
}

function showView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  const target = document.getElementById(`view-${name}`);
  if (target) target.classList.add("active");
}

function saveData() {
  const badge = document.getElementById("sync-badge");
  try {
    localStorage.setItem("roviac_visits", JSON.stringify(visits));
    if (badge) badge.textContent = "Local OK";
  } catch (err) {
    if (badge) badge.textContent = "Storage full";
  }
}

function renderHome() {
  const list = document.getElementById("visits-list");
  if (!list) return;
  if (visits.length === 0) {
    list.innerHTML = `<div class="card muted">${t("home.empty")}</div>`;
    return;
  }
  list.innerHTML = visits
    .map((v) => {
      const items = Array.isArray(v.items) ? v.items : [];
      const issues = items.filter((i) => i.status === "issue").length;
      const safeId = escapeHtml(String(v.id));
      return `
        <div class="card clickable" onclick="openVisit('${safeId}')">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <div>
              <strong>${escapeHtml(v.project || "")}</strong>
              <p class="muted">${escapeHtml(v.date || "")} · ${escapeHtml(v.inspector || "")} · ${items.length} pts${issues ? ` · <span style="color:var(--issue)">${issues}${t("item.status_issue")}</span>` : ""}</p>
            </div>
            <button type="button" class="btn small secondary" onclick="event.stopPropagation(); deleteVisit('${safeId}')">${t("common.delete")}</button>
          </div>
        </div>
      `;
    })
    .join("");
}

function openNewVisitModal() {
  const dateEl = document.getElementById("new-visit-date");
  const modal = document.getElementById("modal-visit");
  if (dateEl) dateEl.value = new Date().toISOString().split("T")[0];
  if (modal) modal.classList.remove("hidden");
}

function closeNewVisitModal() {
  const modal = document.getElementById("modal-visit");
  if (modal) modal.classList.add("hidden");
  const form = document.getElementById("visit-form");
  if (form) form.reset();
}

function createVisit(e) {
  if (e && typeof e.preventDefault === "function") e.preventDefault();

  const projectEl = document.getElementById("new-visit-project");
  const inspectorEl = document.getElementById("new-visit-inspector");
  const dateEl = document.getElementById("new-visit-date");

  const project = projectEl ? projectEl.value.trim() : "";
  const inspector = inspectorEl ? inspectorEl.value.trim() : "";
  const date = dateEl && dateEl.value ? dateEl.value : new Date().toISOString().split("T")[0];

  if (!project || !inspector) {
    if (projectEl && !project) projectEl.focus();
    else if (inspectorEl && !inspector) inspectorEl.focus();
    return;
  }

  const visit = {
    id: Date.now().toString(),
    project,
    inspector,
    date,
    signature: "",
    items: []
  };

  visits = [visit, ...visits];
  saveData();

  if
