"use strict";
const $ = (s) => document.querySelector(s);

/* ---------------- 中英文 ---------------- */
const I18N = {
  zh: {
    siteName: "打印站", connecting: "正在连接…", noService: "无法连接到打印服务", locked: "已锁定",
    switchLang: "EN", switchLangLabel: "Switch to English",
    pinTitle: "输入 PIN 码", pinHint: "这台打印机需要 PIN 码才能使用。", pinLabel: "PIN 码", pinEnter: "进入", needPin: "需要 PIN 码",
    uploadArea: "上传文件", dropTitle: "把文件拖到这里", dropSub: "或 <u>点击选择文件</u>，可一次选多个",
    typesOffice: "PDF、图片、Word、Excel、PPT、TXT", typesBasic: "PDF、图片、TXT", sizeLine: "单个文件不超过 {mb} MB",
    rulesTitle: "打印须知",
    rTypes: "支持的格式：<b>{types}</b>",
    rSize: "单个文件不超过 <b>{mb} MB</b>；一次可以选多个文件，数量和总大小不限",
    rPaper: "纸张为 <b>{paper}</b>，图片会自动缩放到整页", rPaperAuto: "使用打印机默认纸张，图片会自动缩放到整页",
    rPdf: "设置了打开密码的 PDF 无法打印，请先去掉密码",
    rOffice: "Word、Excel、PPT 会先转换成 PDF，排版可能和电脑上略有不同；需要完全一致时，请先在电脑上导出 PDF",
    rNoOffice: "不支持 Word、Excel、PPT，请先在电脑上导出 PDF",
    rText: "TXT 支持 UTF-8 和 GBK 编码，长行会自动换行",
    rPages: "页码可以写成 <b>1-3,5</b>，留空打印全部",
    rPrivacy: "文件交给打印机后立即从服务器删除，打印完成后不保留副本；已结束的任务 {min} 分钟后从列表中移除",
    optPrinter: "打印机", optCopies: "份数", copiesDec: "减少一份", copiesInc: "增加一份",
    optSides: "单双面", simplex: "单面", duplex: "双面", optColor: "颜色", color: "彩色", mono: "黑白",
    optPages: "页码", pagesPh: "全部页，或如 1-3,5",
    clearFiles: "清空", print: "打印", printN: "打印 {n} 个文件",
    uploading: "正在上传…", uploadingN: "正在上传 {i}/{n}…", processing: "上传完成，正在处理…", busy: "正在上传，请稍等",
    queueTitle: "打印队列", clearDone: "清除已结束", jobsEmpty: "还没有打印任务。上传文件后会出现在这里。",
    skipped: "已跳过：{list}", badType: "{name}（格式不支持）", tooBig: "{name}（超过 {mb} MB）", sep: "、",
    badPages: "页码格式不对。写法示例：1-3,5，留空表示全部页。",
    sent1: "已发送到打印机", sentN: "已发送 {n} 个文件到打印机",
    notSent: "下面的文件没有发送成功，仍留在列表里：", uploadFail: "上传失败",
    netErr: "网络中断，上传没有完成。请检查是否还连着同一个 Wi-Fi。", reqFail: "请求失败（{s}）",
    disconnected: "连接中断，正在重试", noPrinter: "没有找到打印机",
    pPrinting: "{name} 正在打印", pDisabled: "{name} 已停用", pIdle: "{name} 就绪",
    cancelled: "已取消", cancel: "取消", cancelLabel: "取消打印 {name}", removeLabel: "移除 {name}",
    copiesN: "{n} 份，", justNow: "刚刚", minAgo: "{n} 分钟前", hourAgo: "{n} 小时前",
    sWaiting: "等待中", sConverting: "正在转换", sQueued: "排队中", sPrinting: "正在打印",
    sDone: "已打印", sFailed: "失败", sCancelled: "已取消",
  },
  en: {
    siteName: "Print Station", connecting: "Connecting…", noService: "Can't reach the print service", locked: "Locked",
    switchLang: "中文", switchLangLabel: "切换到中文",
    pinTitle: "Enter PIN", pinHint: "This printer requires a PIN.", pinLabel: "PIN", pinEnter: "Continue", needPin: "PIN required",
    uploadArea: "Upload files", dropTitle: "Drop files here", dropSub: "or <u>choose files</u> — you can pick several",
    typesOffice: "PDF, images, Word, Excel, PowerPoint, TXT", typesBasic: "PDF, images, TXT", sizeLine: "Up to {mb} MB per file",
    rulesTitle: "Printing notes",
    rTypes: "Supported formats: <b>{types}</b>",
    rSize: "Each file can be up to <b>{mb} MB</b>. Pick as many files as you like — there's no total limit.",
    rPaper: "Paper size is <b>{paper}</b>. Images are scaled to fit the page.", rPaperAuto: "Uses the printer's default paper. Images are scaled to fit the page.",
    rPdf: "Password-protected PDFs can't be printed. Remove the password first.",
    rOffice: "Word, Excel and PowerPoint files are converted to PDF first, so the layout may differ slightly. For an exact match, export to PDF on your computer.",
    rNoOffice: "Word, Excel and PowerPoint aren't supported. Export to PDF on your computer first.",
    rText: "TXT files can be UTF-8 or GBK; long lines wrap automatically.",
    rPages: "Page ranges look like <b>1-3,5</b>. Leave empty to print every page.",
    rPrivacy: "Files are deleted from the server as soon as they're sent to the printer, and nothing is kept after printing. Finished jobs leave the list after {min} minutes.",
    optPrinter: "Printer", optCopies: "Copies", copiesDec: "One fewer copy", copiesInc: "One more copy",
    optSides: "Sides", simplex: "One-sided", duplex: "Two-sided", optColor: "Color", color: "Color", mono: "B&W",
    optPages: "Pages", pagesPh: "All, or e.g. 1-3,5",
    clearFiles: "Clear", print: "Print", printN: "Print {n} files",
    uploading: "Uploading…", uploadingN: "Uploading {i} of {n}…", processing: "Uploaded, processing…", busy: "Upload in progress, please wait",
    queueTitle: "Print queue", clearDone: "Clear finished", jobsEmpty: "No print jobs yet. Files you upload will show up here.",
    skipped: "Skipped: {list}", badType: "{name} (unsupported type)", tooBig: "{name} (over {mb} MB)", sep: ", ",
    badPages: "Invalid page range. Example: 1-3,5. Leave empty for all pages.",
    sent1: "Sent to the printer", sentN: "Sent {n} files to the printer",
    notSent: "These files weren't sent and are still in the list:", uploadFail: "Upload failed",
    netErr: "The connection dropped before the upload finished. Check that you're still on the same Wi-Fi.", reqFail: "Request failed ({s})",
    disconnected: "Connection lost, retrying", noPrinter: "No printer found",
    pPrinting: "{name} is printing", pDisabled: "{name} is stopped", pIdle: "{name} is ready",
    cancelled: "Cancelled", cancel: "Cancel", cancelLabel: "Cancel printing {name}", removeLabel: "Remove {name}",
    copiesN: "{n} copies · ", justNow: "just now", minAgo: "{n} min ago", hourAgo: "{n} h ago",
    sWaiting: "Waiting", sConverting: "Converting", sQueued: "Queued", sPrinting: "Printing",
    sDone: "Printed", sFailed: "Failed", sCancelled: "Cancelled",
  },
};
let LANG = localStorage.getItem("lang") || (/^zh/i.test(navigator.language) ? "zh" : "en");
if (!I18N[LANG]) LANG = "zh";
function t(key, vars = {}) {
  const s = I18N[LANG][key] ?? I18N.zh[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
}

/* ---------------- 常量与状态 ---------------- */
const KIND = {
  ".pdf": "pdf",
  ".jpg": "image", ".jpeg": "image", ".png": "image", ".gif": "image", ".tif": "image", ".tiff": "image",
  ".doc": "doc", ".docx": "doc", ".odt": "doc", ".rtf": "doc",
  ".xls": "sheet", ".xlsx": "sheet", ".ods": "sheet", ".csv": "sheet",
  ".ppt": "slides", ".pptx": "slides", ".odp": "slides",
  ".txt": "text",
};
const OFFICE_EXT = [".doc", ".docx", ".odt", ".rtf", ".xls", ".xlsx", ".ods", ".csv", ".ppt", ".pptx", ".odp"];
const STATUS = {
  waiting:    { key: "sWaiting",    icon: "i-clock" },
  converting: { key: "sConverting", icon: "i-convert", spin: true },
  queued:     { key: "sQueued",     icon: "i-clock" },
  printing:   { key: "sPrinting",   icon: "i-printer" },
  done:       { key: "sDone",       icon: "i-check" },
  failed:     { key: "sFailed",     icon: "i-alert" },
  cancelled:  { key: "sCancelled",  icon: "i-x" },
};
const ACTIVE = new Set(["waiting", "converting", "queued", "printing"]);
const MB = 1048576;

let info = null;
let accepted = [];        // 本机实际能打印的扩展名
let picked = [];          // 待打印的 File
let opts = { duplex: "0", mono: "0" };
let pollTimer = null;
let uploading = false;
let lastStatus = null;    // 切换语言时用来重画
let printerState = { state: "unknown", key: "connecting", vars: {} };

const ext = (n) => (n.match(/\.[^.]+$/) || [""])[0].toLowerCase();
const kindOf = (n) => KIND[ext(n)] || "text";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const icon = (id, cls = "ic") => `<svg class="${cls}"><use href="#${id}"/></svg>`;
const ftile = (kind) => `<span class="ftile" data-kind="${kind}">${icon("f-" + kind)}</span>`;

function size(b) {
  if (b < 1024) return b + " B";
  if (b < MB) return (b / 1024).toFixed(0) + " KB";
  return (b / MB).toFixed(1) + " MB";
}
function ago(ts) {
  const s = Date.now() / 1000 - ts;
  if (s < 60) return t("justNow");
  if (s < 3600) return t("minAgo", { n: Math.floor(s / 60) });
  if (s < 86400) return t("hourAgo", { n: Math.floor(s / 3600) });
  return new Date(ts * 1000).toLocaleDateString(LANG === "zh" ? "zh-CN" : "en");
}
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 3200);
}
async function api(path, options = {}) {
  const r = await fetch(path, {
    credentials: "same-origin", ...options,
    headers: { "X-Lang": LANG, ...(options.headers || {}) },
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { showPin(); throw new Error(data.error || t("needPin")); }
  if (!r.ok) throw new Error(data.error || t("reqFail", { s: r.status }));
  return data;
}

/* ---------------- 语言切换 ---------------- */
function applyLang() {
  document.documentElement.lang = LANG === "zh" ? "zh-CN" : "en";
  document.querySelectorAll("[data-i]").forEach((el) => { el.textContent = t(el.dataset.i); });
  document.querySelectorAll("[data-i-html]").forEach((el) => { el.innerHTML = t(el.dataset.iHtml); });
  document.querySelectorAll("[data-i-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.iAria)));
  document.querySelectorAll("[data-i-ph]").forEach((el) => { el.placeholder = t(el.dataset.iPh); });
  $("#lang-label").textContent = t("switchLang");
  $("#lang-btn").setAttribute("aria-label", t("switchLangLabel"));
  $("#lang-btn").title = t("switchLangLabel");
  renderInfo();
  renderPrinterState();
  if (!uploading) renderPicked();
  if (lastStatus) { renderJobs.last = null; renderPrinters(lastStatus); renderJobs(lastStatus.jobs); }
}
$("#lang-btn").addEventListener("click", () => {
  LANG = LANG === "zh" ? "en" : "zh";
  localStorage.setItem("lang", LANG);
  applyLang();
  if (!$("#view-main").hidden) poll();  // 任务的错误提示由服务端翻译，重新取一次
});

/* ---------------- 启动 ---------------- */
async function boot() {
  applyLang();
  try {
    info = await api("/api/info");
  } catch {
    setPrinterState("none", "noService");
    return;
  }
  // 没装 LibreOffice 时 Office 格式会在服务端转换失败，这里直接不收
  accepted = info.accept.filter((e) => info.office || !OFFICE_EXT.includes(e));
  $("#file-input").accept = accepted.join(",");
  renderInfo();
  if (info.needPin && !info.authed) showPin();
  else showMain();
}

// 站名、格式说明、打印须知：都依赖服务端配置和当前语言
function renderInfo() {
  const name = (info && info.name) || t("siteName");
  $("#site-name").textContent = name;
  document.title = name;
  if (!info) return;
  const types = t(info.office ? "typesOffice" : "typesBasic");
  $("#drop-types").textContent = `${types} · ${t("sizeLine", { mb: info.maxMb })}`;
  const rules = [
    t("rTypes", { types: esc(types) }),
    t("rSize", { mb: info.maxMb }),
    info.paper ? t("rPaper", { paper: esc(info.paper) }) : t("rPaperAuto"),
    t("rPdf"),
    t(info.office ? "rOffice" : "rNoOffice"),
    t("rText"),
    t("rPages"),
    t("rPrivacy", { min: info.keepMinutes }),
  ];
  $("#rules-list").innerHTML = rules.map((r) => `<li>${r}</li>`).join("");
}

function showPin() {
  clearTimeout(pollTimer);
  $("#view-main").hidden = true;
  $("#view-pin").hidden = false;
  setPrinterState("unknown", "locked");
  $("#pin-input").focus();
}
function showMain() {
  $("#view-pin").hidden = true;
  $("#view-main").hidden = false;
  poll();
}

$("#pin-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#pin-err").textContent = "";
  try {
    await api("/api/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: $("#pin-input").value }),
    });
    info.authed = true;
    showMain();
  } catch (err) {
    $("#pin-err").textContent = err.message;
    $("#pin-input").select();
  }
});

/* ---------------- 选择文件 ---------------- */
const drop = $("#drop");
["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => {
  e.preventDefault(); drop.classList.add("over");
}));
["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => {
  e.preventDefault();
  if (ev === "dragleave" && drop.contains(e.relatedTarget)) return;
  drop.classList.remove("over");
}));
drop.addEventListener("drop", (e) => addFiles(e.dataTransfer.files));
// 整个页面都可以接收拖放，避免浏览器直接打开文件
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => { e.preventDefault(); if (!drop.contains(e.target)) addFiles(e.dataTransfer.files); });
$("#file-input").addEventListener("change", (e) => { addFiles(e.target.files); e.target.value = ""; });

function addFiles(list) {
  if (!info || $("#view-main").hidden) return;  // 还没连上服务或处于 PIN 页时忽略拖入的文件
  if (uploading) { toast(t("busy")); return; }
  const okExt = new Set(accepted);
  const bad = [];
  for (const f of list) {
    if (!okExt.has(ext(f.name))) { bad.push(t("badType", { name: f.name })); continue; }
    if (f.size > info.maxMb * MB) { bad.push(t("tooBig", { name: f.name, mb: info.maxMb })); continue; }
    picked.push(f);
  }
  if (bad.length) toast(t("skipped", { list: bad.join(t("sep")) }));
  renderPicked();
}

function renderPicked(keepError = false) {
  $("#compose").hidden = picked.length === 0;
  if (!keepError) $("#compose-err").textContent = "";
  $("#file-list").innerHTML = picked.map((f, i) => `
    <li>
      ${ftile(kindOf(f.name))}
      <div class="fname"><b title="${esc(f.name)}">${esc(f.name)}</b><small>${size(f.size)}</small></div>
      <button type="button" class="icon-btn" data-remove="${i}" aria-label="${esc(t("removeLabel", { name: f.name }))}">${icon("i-x")}</button>
    </li>`).join("");
  $("#print-label").textContent = picked.length > 1 ? t("printN", { n: picked.length }) : t("print");
}
$("#file-list").addEventListener("click", (e) => {
  const b = e.target.closest("[data-remove]");
  if (!b || uploading) return;
  picked.splice(+b.dataset.remove, 1);
  renderPicked();
});
$("#clear-files").addEventListener("click", () => { if (uploading) return; picked = []; renderPicked(); });

/* ---------------- 选项 ---------------- */
document.querySelectorAll(".seg").forEach((seg) => {
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("button[role=radio]");
    if (!b) return;
    seg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", x === b));
    opts[b.dataset.group] = b.dataset.value;
  });
  seg.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const bs = [...seg.querySelectorAll("button")];
    const i = bs.indexOf(document.activeElement);
    const n = bs[(i + (e.key === "ArrowRight" ? 1 : bs.length - 1)) % bs.length];
    n.focus(); n.click();
  });
});
const copies = $("#copies");
const clampCopies = (v) => Math.max(1, Math.min(99, parseInt(v, 10) || 1));
$("#copies-dec").addEventListener("click", () => { copies.value = clampCopies(+copies.value - 1); });
$("#copies-inc").addEventListener("click", () => { copies.value = clampCopies(+copies.value + 1); });
copies.addEventListener("change", () => { copies.value = clampCopies(copies.value); });

/* ---------------- 提交打印：一个文件一个请求 ---------------- */
// 服务端只限制单个文件大小，所以逐个上传；某个文件失败不影响其他文件
function sendOne(file, fields, onProgress, onUploaded) {
  return new Promise((resolve) => {
    const fd = new FormData();
    fd.append("files", file, file.name);
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/print");
    xhr.setRequestHeader("X-Lang", LANG);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.upload.onload = onUploaded;  // 大文件传完后服务端还要存盘，别让人以为卡住了
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch {}
      resolve({ status: xhr.status, error: data.error || (xhr.status >= 400 ? t("uploadFail") : null) });
    };
    xhr.onerror = () => resolve({ status: 0, error: t("netErr") });
    xhr.send(fd);
  });
}

$("#print-btn").addEventListener("click", async () => {
  if (uploading || !picked.length) return;
  const pages = $("#pages").value.replace(/\s+/g, "").replace(/，/g, ",");
  if (pages && !/^\d+(-\d+)?(,\d+(-\d+)?)*$/.test(pages)) {
    $("#compose-err").textContent = t("badPages");
    $("#pages").focus();
    return;
  }
  const fields = { copies: clampCopies(copies.value), duplex: opts.duplex, mono: opts.mono, pages };
  if (!$("#opt-printer").hidden) fields.printer = $("#printer-select").value;

  const btn = $("#print-btn"), bar = $("#progress"), label = $("#print-label");
  const files = [...picked];
  const total = files.reduce((s, f) => s + f.size, 0) || 1;
  let doneBytes = 0, sent = 0;
  const failed = [];      // { file, error }
  let stopAt = files.length, needLogin = false;
  uploading = true; btn.disabled = true; $("#compose-err").textContent = "";

  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    label.textContent = files.length > 1 ? t("uploadingN", { i: i + 1, n: files.length }) : t("uploading");
    const r = await sendOne(f, fields,
      (frac) => { bar.style.width = ((doneBytes + frac * f.size) / total * 100) + "%"; },
      () => { label.textContent = t("processing"); });
    doneBytes += f.size;
    if (r.status === 401) { stopAt = i; needLogin = true; break; }  // 没传的文件留着，登录后继续
    if (r.status === 0) { failed.push({ file: f, error: r.error }); stopAt = i + 1; break; }  // 断网：后面的也别试了
    if (r.status >= 400) { failed.push({ file: f, error: r.error }); continue; }
    sent++;
    poll();
  }

  uploading = false; btn.disabled = false; bar.style.width = "0";
  picked = [...failed.map((x) => x.file), ...files.slice(stopAt)];
  renderPicked(true);
  if (failed.length) {
    $("#compose-err").innerHTML = esc(t("notSent")) + "<br>" +
      failed.map((x) => `${esc(x.file.name)}：${esc(x.error)}`).join("<br>");
  }
  if (sent) {
    if (!picked.length) $("#pages").value = "";
    drop.classList.remove("feed"); void drop.offsetWidth; drop.classList.add("feed");
    toast(sent > 1 ? t("sentN", { n: sent }) : t("sent1"));
  }
  if (needLogin) return showPin();
  poll();
});
drop.addEventListener("animationend", () => drop.classList.remove("feed"));

/* ---------------- 状态轮询 ---------------- */
function setPrinterState(state, key, vars = {}) {
  printerState = { state, key, vars };
  renderPrinterState();
}
function renderPrinterState() {
  const el = $("#printer-state");
  el.dataset.state = printerState.state;
  el.querySelector(".label").textContent = t(printerState.key, printerState.vars);
}

async function poll() {
  clearTimeout(pollTimer);
  let data;
  try {
    data = await api("/api/status");
  } catch {
    if (!$("#view-pin").hidden) return;
    setPrinterState("none", "disconnected");
    pollTimer = setTimeout(poll, 5000);
    return;
  }
  lastStatus = data;
  renderPrinters(data);
  renderJobs(data.jobs);
  const busy = data.jobs.some((j) => ACTIVE.has(j.status));
  pollTimer = setTimeout(poll, busy ? 1500 : 5000);
}

function renderPrinters({ printers, default: def }) {
  const sel = $("#printer-select");
  $("#opt-printer").hidden = printers.length < 2;
  const cur = sel.value || def;
  const html = printers.map((p) => `<option value="${esc(p.name)}">${esc(p.name.replace(/_/g, " "))}</option>`).join("");
  if (sel.innerHTML !== html) { sel.innerHTML = html; sel.value = cur; }

  const p = printers.find((x) => x.name === (sel.value || def));
  if (!p) return setPrinterState("none", "noPrinter");
  const name = p.name.replace(/_/g, " ");
  if (p.state === "printing") setPrinterState("printing", "pPrinting", { name });
  else if (p.state === "disabled") setPrinterState("disabled", "pDisabled", { name });
  else setPrinterState("idle", "pIdle", { name });
}

function renderJobs(jobs) {
  $("#jobs-empty").hidden = jobs.length > 0;
  $("#clear-done").hidden = !jobs.some((j) => !ACTIVE.has(j.status));
  const html = jobs.map((j) => {
    const s = STATUS[j.status] || STATUS.waiting;
    const action = ACTIVE.has(j.status)
      ? `<button type="button" class="icon-btn" data-cancel="${esc(j.id)}" aria-label="${esc(t("cancelLabel", { name: j.name }))}" title="${esc(t("cancel"))}">${icon("i-x")}</button>`
      : "";
    return `
    <li class="job" data-status="${esc(j.status)}">
      ${ftile(esc(j.kind))}
      <div class="fname">
        <b title="${esc(j.name)}">${esc(j.name)}</b>
        <div class="meta">
          <span class="state">${icon(s.icon, s.spin ? "ic spin" : "ic")}${esc(t(s.key))}</span>
          <span>${j.copies > 1 ? esc(t("copiesN", { n: j.copies })) : ""}${esc(ago(j.created))}</span>
        </div>
        ${j.error ? `<div class="why">${esc(j.error)}</div>` : ""}
      </div>
      ${action}
    </li>`;
  }).join("");
  // 内容没变就不重建列表：否则每 1.5 秒换掉一次按钮，手机上慢一点的点按和键盘焦点都会丢
  if (html !== renderJobs.last) { $("#jobs").innerHTML = html; renderJobs.last = html; }
}

$("#jobs").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-cancel]");
  if (!b) return;
  b.disabled = true;
  try { await api(`/api/jobs/${b.dataset.cancel}/cancel`, { method: "POST" }); toast(t("cancelled")); }
  catch (err) { toast(err.message); b.disabled = false; }
  poll();
});
$("#clear-done").addEventListener("click", async () => {
  await api("/api/jobs/clear", { method: "POST" }).catch(() => {});
  poll();
});
document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("#view-main").hidden) poll(); });

boot();
