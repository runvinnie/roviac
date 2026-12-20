const I18N = {
  es: {
    "app.tagline": "App móvil para convertir cada visita a obra en un informe impecable.",
    "common.back": "← Volver",
    "common.cancel": "Cancelar",
    "common.create": "Crear",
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

let currentLang = localStorage.getItem("roviac_lang") || "es";
let visits = JSON.parse(localStorage.getItem("roviac_visits") || "[]");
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
    document.getElementById("btn-install").classList.remove("hidden");
  });
}

async function installApp() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  document.getElementById("btn-install").classList.add("hidden");
}

function t(key, lang = currentLang) {
  return (I18N[lang] && I18N[lang][key]) || key;
}

function setLanguage(lang) {
  currentLang = lang;
  localStorage.setItem("roviac_lang", lang);
  document.documentElement.lang = lang;
  document.getElementById("btn-es").classList.toggle("active", lang === "es");
  document.getElementById("btn-en").classList.toggle("active", lang === "en");
  document.getElementById("report-lang-select").value = lang;
  updateBrandLogo(lang);
  applyTranslations();
  renderHome();
  if (activeVisitId) renderVisit();
  if (document.getElementById("view-report").classList.contains("active")) renderReport();
}

function applyTranslations() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.getAttribute("data-i18n"));
  });
}

function showView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.getElementById(`view-${name}`).classList.add("active");
}

function saveData() {
  try {
    localStorage.setItem("roviac_visits", JSON.stringify(visits));
    document.getElementById("sync-badge").textContent = "Local OK";
  } catch (err) {
    document.getElementById("sync-badge").textContent = "Storage full";
  }
}

function renderHome() {
  const list = document.getElementById("visits-list");
  if (visits.length === 0) {
    list.innerHTML = `<div class="card muted">${t("home.empty")}</div>`;
    return;
  }
  list.innerHTML = visits
    .map((v) => {
      const issues = v.items.filter((i) => i.status === "issue").length;
      return `
        <div class="card clickable" onclick="openVisit('${v.id}')">
          <strong>${escapeHtml(v.project)}</strong>
          <p class="muted">${v.date} · ${escapeHtml(v.inspector)} · ${v.items.length} pts${issues ? ` · <span style="color:var(--issue)">${issues} ${t("item.status_issue")}</span>` : ""}</p>
        </div>
      `;
    })
    .join("");
}

function openNewVisitModal() {
  document.getElementById("new-visit-date").value = new Date().toISOString().split("T")[0];
  document.getElementById("modal-visit").classList.remove("hidden");
}

function closeNewVisitModal() {
  document.getElementById("modal-visit").classList.add("hidden");
}

function createVisit(e) {
  e.preventDefault();
  const visit = {
    id: Date.now().toString(),
    project: document.getElementById("new-visit-project").value.trim(),
    inspector: document.getElementById("new-visit-inspector").value.trim(),
    date: document.getElementById("new-visit-date").value,
    signature: "",
    items: []
  };
  visits.unshift(visit);
  saveData();
  e.target.reset();
  closeNewVisitModal();
  renderHome();
  openVisit(visit.id);
}

function openVisit(id) {
  activeVisitId = id;
  renderVisit();
  showView("visit");
}

function getActiveVisit() {
  return visits.find((v) => v.id === activeVisitId);
}

function renderVisit() {
  const visit = getActiveVisit();
  if (!visit) return;
  document.getElementById("visit-title-display").textContent = visit.project;
  document.getElementById("visit-date-display").textContent = visit.date;
  document.getElementById("visit-inspector-display").textContent = visit.inspector;

  const counts = { ok: 0, issue: 0, pending: 0, na: 0 };
  visit.items.forEach((i) => counts[i.status]++);
  document.getElementById("visit-counters").innerHTML = `
    <span class="tag ok">${counts.ok} ${t("item.status_ok")}</span>
    <span class="tag issue">${counts.issue} ${t("item.status_issue")}</span>
    <span class="tag pending">${counts.pending} ${t("item.status_pending")}</span>
    <span class="tag na">${counts.na} ${t("item.status_na")}</span>
  `;

  const list = document.getElementById("items-list");
  if (visit.items.length === 0) {
    list.innerHTML = `<div class="card muted">${t("visit.empty_items")}</div>`;
    return;
  }
  list.innerHTML = visit.items
    .map(
      (i) => `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>${escapeHtml(i.title)}</strong>
          <span class="tag ${i.status}">${t("item.status_" + i.status)}</span>
        </div>
        ${i.notes ? `<p class="muted" style="margin-top:6px;">${escapeHtml(i.notes)}</p>` : ""}
        ${i.photo ? `<img src="${i.photo}" class="photo-preview" style="margin-top:8px;" />` : ""}
      </div>
    `
    )
    .join("");
}

function openNewItemForm() {
  pendingPhotoDataUrl = "";
  stopVoiceDictation();
  document.getElementById("item-form").reset();
  document.getElementById("voice-status").textContent = "";
  document.getElementById("photo-preview").classList.add("hidden");
  showView("item");
}

function toggleVoiceDictation() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const statusEl = document.getElementById("voice-status");
  const btn = document.getElementById("btn-voice");
  if (!SpeechRec) {
    statusEl.textContent = t("item.voice_unsupported");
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
    btn.classList.add("listening");
    statusEl.textContent = t("item.voice_listening");
  };
  recognition.onresult = (ev) => {
    const transcript = ev.results[0][0].transcript;
    const notes = document.getElementById("item-notes");
    notes.value = notes.value ? `${notes.value} ${transcript}` : transcript;
  };
  recognition.onend = () => stopVoiceDictation();
  recognition.onerror = () => stopVoiceDictation();
  recognition.start();
}

function stopVoiceDictation() {
  isListening = false;
  document.getElementById("btn-voice").classList.remove("listening");
  document.getElementById("voice-status").textContent = "";
  if (recognition) {
    try { recognition.stop(); } catch (_) {}
    recognition = null;
  }
}

function previewPhoto(e) {
  const file = e.target.files[0];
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
      preview.src = pendingPhotoDataUrl;
      preview.classList.remove("hidden");
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function saveItem(e) {
  e.preventDefault();
  stopVoiceDictation();
  const visit = getActiveVisit();
  const status = document.querySelector('input[name="status"]:checked').value;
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
  if (!visit) return;
  const lang = document.getElementById("report-lang-select").value;
  const counts = { ok: 0, issue: 0, pending: 0, na: 0 };
  visit.items.forEach((i) => counts[i.status]++);

  document.getElementById("report-content").innerHTML = `
    <div style="border-bottom:2px solid var(--primary);padding-bottom:12px;margin-bottom:16px;">
      <img src="${getBrandLogoSrc(lang)}" class="report-logo" alt="ROVIAC" />
      <h2 style="margin-top:10px;">${t("report.heading", lang)}</h2>
      <p class="muted"><strong>${t("visit.project_name", lang)}:</strong> ${escapeHtml(visit.project)} | <strong>${t("visit.date", lang)}:</strong> ${visit.date} | <strong>${t("visit.inspector", lang)}:</strong> ${escapeHtml(visit.inspector)}</p>
    </div>
    <h3>${t("report.summary", lang)}</h3>
    <div class="counters" style="margin-bottom:18px;">
      <span class="tag ok">${counts.ok} ${t("item.status_ok", lang)}</span>
      <span class="tag issue">${counts.issue} ${t("item.status_issue", lang)}</span>
      <span class="tag pending">${counts.pending} ${t("item.status_pending", lang)}</span>
      <span class="tag na">${counts.na} ${t("item.status_na", lang)}</span>
    </div>
    <h3>${t("report.evidences", lang)}</h3>
    ${visit.items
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
  return str.replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

// Arranque
initPWA();
initSignatureCanvas();
setLanguage(currentLang);
