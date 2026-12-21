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
              <p class="muted">${escapeHtml(v.date || "")} · ${escapeHtml(v.inspector || "")} · ${items.length} pts${issues ? ` · <span style="color:var(--issue)">${issues} ${t("item.status_issue")}</span>` : ""}</p>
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

  if (e && e.target && typeof e.target.reset === "function") {
    e.target.reset();
  }
  closeNewVisitModal();
  renderHome();
  openVisit(visit.id);
}

function deleteVisit(id) {
  if (!confirm(t("common.confirm_delete_visit"))) return;
  visits = visits.filter((v) => String(v.id) !== String(id));
  if (String(activeVisitId) === String(id)) {
    activeVisitId = null;
    showView("home");
  }
  saveData();
  renderHome();
}

function deleteActiveVisit() {
  if (!activeVisitId) return;
  deleteVisit(activeVisitId);
}

function openVisit(id) {
  activeVisitId = id;
  renderVisit();
  showView("visit");
}

function getActiveVisit() {
  return visits.find((v) => String(v.id) === String(activeVisitId));
}

function renderVisit() {
  const visit = getActiveVisit();
  if (!visit) return;
  const items = Array.isArray(visit.items) ? visit.items : [];

  document.getElementById("visit-title-display").textContent = visit.project;
  document.getElementById("visit-date-display").textContent = visit.date;
  document.getElementById("visit-inspector-display").textContent = visit.inspector;

  const counts = { ok: 0, issue: 0, pending: 0, na: 0 };
  items.forEach((i) => {
    if (counts[i.status] !== undefined) counts[i.status]++;
  });
  document.getElementById("visit-counters").innerHTML = `
    <span class="tag ok">${counts.ok} ${t("item.status_ok")}</span>
    <span class="tag issue">${counts.issue} ${t("item.status_issue")}</span>
    <span class="tag pending">${counts.pending} ${t("item.status_pending")}</span>
    <span class="tag na">${counts.na} ${t("item.status_na")}</span>
  `;

  const list = document.getElementById("items-list");
  if (items.length === 0) {
    list.innerHTML = `<div class="card muted">${t("visit.empty_items")}</div>`;
    return;
  }
  list.innerHTML = items
    .map(
      (i) => `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong>${escapeHtml(i.title)}</strong>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="tag ${i.status}">${t("item.status_" + i.status)}</span>
            <button type="button" class="btn small secondary" onclick="deleteItem('${escapeHtml(String(i.id))}')">${t("common.delete")}</button>
          </div>
        </div>
        ${i.notes ? `<p class="muted" style="margin-top:6px;">${escapeHtml(i.notes)}</p>` : ""}
        ${i.photo ? `<img src="${i.photo}" class="photo-preview" style="margin-top:8px;" />` : ""}
      </div>
    `
    )
    .join("");
}

function deleteItem(itemId) {
  const visit = getActiveVisit();
  if (!visit || !Array.isArray(visit.items)) return;
  if (!confirm(t("common.confirm_delete_item"))) return;
  visit.items = visit.items.filter((i) => String(i.id) !== String(itemId));
  saveData();
  renderVisit();
}

function openNewItemForm() {
  pendingPhotoDataUrl = "";
  stopVoiceDictation();
  const form = document.getElementById("item-form");
  if (form) form.reset();
  const voiceStatus = document.getElementById("voice-status");
  if (voiceStatus) voiceStatus.textContent = "";
  const preview = document.getElementById("photo-preview");
  if (preview) preview.classList.add("hidden");
  showView("item");
}

function toggleVoiceDictation() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const statusEl = document.getElementById("voice-status");
  const btn = document.getElementById("btn-voice");
  if (!SpeechRec) {
    if (statusEl) statusEl.textContent = t("item.voice_unsupported");
    return;
  }
  if (isListening) {
    stopVoiceDictation();
    return;
  }
  recognition = new SpeechRec();
  recognition.lang = currentLang === "en" ? "en-US" : "es-ES";
  recognition.interimResults = false;
  recognition.onstart = () => {
    isListening = true;
    if (btn) btn.classList.add("listening");
    if (statusEl) statusEl.textContent = t("item.voice_listening");
  };
  recognition.onresult = (ev) => {
    const transcript = ev.results[0][0].transcript;
    const notes = document.getElementById("item-notes");
    if (notes) notes.value = notes.value ? `${notes.value} ${transcript}` : transcript;
  };
  recognition.onend = () => stopVoiceDictation();
  recognition.onerror = () => stopVoiceDictation();
  recognition.start();
}

function stopVoiceDictation() {
  isListening = false;
  const btn = document.getElementById("btn-voice");
  const statusEl = document.getElementById("voice-status");
  if (btn) btn.classList.remove("listening");
  if (statusEl) statusEl.textContent = "";
  if (recognition) {
    try { recognition.stop(); } catch (_) {}
    recognition = null;
  }
}

function previewPhoto(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (ev) {
    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement("canvas");
      const maxWidth = 900;
      const scale = Math.min(1, maxWidth / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      pendingPhotoDataUrl = canvas.toDataURL("image/jpeg", 0.65);
      const preview = document.getElementById("photo-preview");
      if (preview) {
        preview.src = pendingPhotoDataUrl;
        preview.classList.remove("hidden");
      }
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function saveItem(e) {
  e.preventDefault();
  stopVoiceDictation();
  const visit = getActiveVisit();
  if (!visit) return;
  const checked = document.querySelector('input[name="status"]:checked');
  const status = checked ? checked.value : "ok";
  if (!Array.isArray(visit.items)) visit.items = [];
  visit.items.push({
    id: Date.now().toString(),
    title: document.getElementById("item-title").value.trim(),
    status,
    notes: document.getElementById("item-notes").value.trim(),
    photo: pendingPhotoDataUrl
  });
  saveData();
  renderVisit();
  showView("visit");
}

function initSignatureCanvas() {
  const canvas = document.getElementById("sig-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#1c2833";

  const getPos = (e) => {
    const rect = canvas.getBoundingClientRect();
    const src = e.touches ? e.touches[0] : e;
    return {
      x: ((src.clientX - rect.left) / rect.width) * canvas.width,
      y: ((src.clientY - rect.top) / rect.height) * canvas.height
    };
  };

  const start = (e) => {
    e.preventDefault();
    isDrawing = true;
    const p = getPos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const move = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };
  const end = () => {
    if (!isDrawing) return;
    isDrawing = false;
    const visit = getActiveVisit();
    if (visit) {
      visit.signature = canvas.toDataURL("image/png");
      saveData();
      renderReport();
    }
  };

  canvas.addEventListener("mousedown", start);
  canvas.addEventListener("mousemove", move);
  window.addEventListener("mouseup", end);
  canvas.addEventListener("touchstart", start, { passive: false });
  canvas.addEventListener("touchmove", move, { passive: false });
  window.addEventListener("touchend", end);
}

function loadSignatureToCanvas(dataUrl) {
  const canvas = document.getElementById("sig-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!dataUrl) return;
  const img = new Image();
  img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.src = dataUrl;
}

function clearSignature() {
  const visit = getActiveVisit();
  if (!visit) return;
  visit.signature = "";
  saveData();
  loadSignatureToCanvas("");
  renderReport();
}

function openReportView() {
  const visit = getActiveVisit();
  loadSignatureToCanvas(visit ? visit.signature : "");
  renderReport();
  showView("report");
}

function prepareAndPrint() {
  renderReport();
  window.print();
}

function renderReport() {
  const visit = getActiveVisit();
  const container = document.getElementById("report-content");
  if (!visit || !container) return;
  const langSelect = document.getElementById("report-lang-select");
  const lang = langSelect ? langSelect.value : currentLang;
  const items = Array.isArray(visit.items) ? visit.items : [];
  const counts = { ok: 0, issue: 0, pending: 0, na: 0 };
  items.forEach((i) => {
    if (counts[i.status] !== undefined) counts[i.status]++;
  });

  container.innerHTML = `
    <div style="border-bottom:2px solid var(--primary);padding-bottom:12px;margin-bottom:16px;">
      <img src="${getBrandLogoSrc(lang)}" class="report-logo" alt="ROVIAC" />
      <h2 style="margin-top:10px;">${t("report.heading", lang)}</h2>
      <p class="muted"><strong>${t("visit.project_name", lang)}:</strong> ${escapeHtml(visit.project)} | <strong>${t("visit.date", lang)}:</strong> ${escapeHtml(visit.date)} | <strong>${t("visit.inspector", lang)}:</strong> ${escapeHtml(visit.inspector)}</p>
    </div>
    <h3>${t("report.summary", lang)}</h3>
    <div class="counters" style="margin-bottom:18px;">
      <span class="tag ok">${counts.ok} ${t("item.status_ok", lang)}</span>
      <span class="tag issue">${counts.issue} ${t("item.status_issue", lang)}</span>
      <span class="tag pending">${counts.pending} ${t("item.status_pending", lang)}</span>
      <span class="tag na">${counts.na} ${t("item.status_na", lang)}</span>
    </div>
    <h3>${t("report.evidences", lang)}</h3>
    ${items
      .map(
        (i, idx) => `
        <div class="report-item">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${idx + 1}. ${escapeHtml(i.title)}</strong>
            <span class="tag ${i.status}">${t("item.status_" + i.status, lang)}</span>
          </div>
          ${i.notes ? `<p style="margin:6px 0 0;font-size:0.9rem;">${escapeHtml(i.notes)}</p>` : ""}
          ${i.photo ? `<img src="${i.photo}" />` : ""}
        </div>
      `
      )
      .join("")}
    ${
      visit.signature
        ? `<div class="report-item"><strong>${t("report.signed", lang)}</strong><br/><img class="report-sig" src="${visit.signature}" /></div>`
        : ""
    }
  `;
}

function escapeHtml(str = "") {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

// Arranque
initPWA();
initSignatureCanvas();
setLanguage(currentLang);
