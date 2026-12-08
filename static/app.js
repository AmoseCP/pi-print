"use strict";
const $ = (s) => document.querySelector(s);

const KIND = {
  ".pdf": "pdf",
  ".jpg": "image", ".jpeg": "image", ".png": "image", ".gif": "image", ".tif": "image", ".tiff": "image",
  ".doc": "doc", ".docx": "doc", ".odt": "doc", ".rtf": "doc",
  ".xls": "sheet", ".xlsx": "sheet", ".ods": "sheet", ".csv": "sheet",
  ".ppt": "slides", ".pptx": "slides", ".odp": "slides",
  ".txt": "text",
};
const STATUS = {
  waiting:    { text: "等待中",   icon: "i-clock" },
  converting: { text: "正在转换", icon: "i-convert", spin: true },
  queued:     { text: "排队中",   icon: "i-clock" },
  printing:   { text: "正在打印", icon: "i-printer" },
  done:       { text: "已打印",   icon: "i-check" },
  failed:     { text: "失败",     icon: "i-alert" },
  cancelled:  { text: "已取消",   icon: "i-x" },
};
const ACTIVE = new Set(["waiting", "converting", "queued", "printing"]);

let info = null;
let accepted = [];        // 本机实际能打印的扩展名
let picked = [];          // 待打印的 File
let opts = { duplex: "0", mono: "0" };
let pollTimer = null;
let uploading = false;

const ext = (n) => (n.match(/\.[^.]+$/) || [""])[0].toLowerCase();
const kindOf = (n) => KIND[ext(n)] || "text";
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const icon = (id, cls = "ic") => `<svg class="${cls}"><use href="#${id}"/></svg>`;
const ftile = (kind) => `<span class="ftile" data-kind="${kind}">${icon("f-" + kind)}</span>`;

function size(b) {
  if (b < 1024) return b + " B";
  if (b < 1048576) return (b / 1024).toFixed(0) + " KB";
  return (b / 1048576).toFixed(1) + " MB";
}
function ago(t) {
  const s = Date.now() / 1000 - t;
  if (s < 60) return "刚刚";
  if (s < 3600) return Math.floor(s / 60) + " 分钟前";
  if (s < 86400) return Math.floor(s / 3600) + " 小时前";
  return new Date(t * 1000).toLocaleDateString("zh-CN");
}
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 2600);
}
async function api(path, options = {}) {
  const r = await fetch(path, { credentials: "same-origin", ...options });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { showPin(); throw new Error(data.error || "需要 PIN 码"); }
  if (!r.ok) throw new Error(data.error || `请求失败（${r.status}）`);
  return data;
}

/* ---------------- 启动 ---------------- */
async function boot() {
  try {
    info = await api("/api/info");
  } catch {
    setPrinterState("none", "无法连接到打印服务");
    return;
  }
  $("#site-name").textContent = info.name;
  document.title = info.name;
  // 没装 LibreOffice 时 Office 格式会在服务端转换失败，这里直接不收
  accepted = info.accept.filter((e) => info.office || !["doc","docx","odt","rtf","xls","xlsx","ods","csv","ppt","pptx","odp"].includes(e.slice(1)));
  $("#file-input").accept = accepted.join(",");
  if (!info.office) $("#drop-types").textContent = "PDF、图片、TXT";
  if (info.needPin && !info.authed) showPin();
  else showMain();
}

function showPin() {
  clearTimeout(pollTimer);
  $("#view-main").hidden = true;
  $("#view-pin").hidden = false;
  setPrinterState("unknown", "已锁定");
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
  const okExt = new Set(accepted);
  const bad = [];
  for (const f of list) {
    if (!okExt.has(ext(f.name))) { bad.push(f.name); continue; }
    if (f.size > info.maxMb * 1048576) { bad.push(f.name + "（超过 " + info.maxMb + " MB）"); continue; }
    picked.push(f);
  }
  if (bad.length) toast("已跳过不支持的文件：" + bad.join("、"));
  renderPicked();
}

function renderPicked() {
  $("#compose").hidden = picked.length === 0;
  $("#compose-err").textContent = "";
  $("#file-list").innerHTML = picked.map((f, i) => `
    <li>
      ${ftile(kindOf(f.name))}
      <div class="fname"><b title="${esc(f.name)}">${esc(f.name)}</b><small>${size(f.size)}</small></div>
      <button type="button" class="icon-btn" data-remove="${i}" aria-label="移除 ${esc(f.name)}">${icon("i-x")}</button>
    </li>`).join("");
  $("#print-label").textContent = picked.length > 1 ? `打印 ${picked.length} 个文件` : "打印";
}
$("#file-list").addEventListener("click", (e) => {
  const b = e.target.closest("[data-remove]");
  if (!b) return;
  picked.splice(+b.dataset.remove, 1);
  renderPicked();
});
$("#clear-files").addEventListener("click", () => { picked = []; renderPicked(); });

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

/* ---------------- 提交打印 ---------------- */
$("#print-btn").addEventListener("click", () => {
  if (uploading || !picked.length) return;
  const pages = $("#pages").value.replace(/\s+/g, "").replace(/，/g, ",");
  if (pages && !/^\d+(-\d+)?(,\d+(-\d+)?)*$/.test(pages)) {
    $("#compose-err").textContent = "页码格式不对。写法示例：1-3,5，留空表示全部页。";
    $("#pages").focus();
    return;
  }
  const fd = new FormData();
  picked.forEach((f) => fd.append("files", f, f.name));
  fd.append("copies", clampCopies(copies.value));
  fd.append("duplex", opts.duplex);
  fd.append("mono", opts.mono);
  fd.append("pages", pages);
  const sel = $("#printer-select");
  if (!$("#opt-printer").hidden) fd.append("printer", sel.value);

  const btn = $("#print-btn"), bar = $("#progress"), label = $("#print-label");
  uploading = true; btn.disabled = true; label.textContent = "正在上传…";
  const xhr = new XMLHttpRequest();
  xhr.open("POST", "/api/print");
  xhr.upload.onprogress = (e) => { if (e.lengthComputable) bar.style.width = (e.loaded / e.total * 100) + "%"; };
  xhr.onload = () => {
    let data = {};
    try { data = JSON.parse(xhr.responseText); } catch {}
    finish();
    if (xhr.status === 401) return showPin();
    if (xhr.status >= 400) { $("#compose-err").textContent = data.error || "上传失败"; return; }
    const n = picked.length;
    picked = []; renderPicked(); $("#pages").value = "";
    drop.classList.remove("feed"); void drop.offsetWidth; drop.classList.add("feed");
    toast(n > 1 ? `已发送 ${n} 个文件到打印机` : "已发送到打印机");
    poll();
  };
  xhr.onerror = () => { finish(); $("#compose-err").textContent = "网络中断，上传没有完成。请检查是否还连着同一个 Wi-Fi。"; };
  xhr.send(fd);
  function finish() {
    uploading = false; btn.disabled = false; bar.style.width = "0";
    renderPicked();
  }
});
drop.addEventListener("animationend", () => drop.classList.remove("feed"));

/* ---------------- 状态轮询 ---------------- */
function setPrinterState(state, text) {
  const el = $("#printer-state");
  el.dataset.state = state;
  el.querySelector(".label").textContent = text;
}

async function poll() {
  clearTimeout(pollTimer);
  let data;
  try {
    data = await api("/api/status");
  } catch {
    if (!$("#view-pin").hidden) return;
    setPrinterState("none", "连接中断，正在重试");
    pollTimer = setTimeout(poll, 5000);
    return;
  }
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
  if (!p) return setPrinterState("none", "没有找到打印机");
  const name = p.name.replace(/_/g, " ");
  if (p.state === "printing") setPrinterState("printing", `${name} 正在打印`);
  else if (p.state === "disabled") setPrinterState("disabled", `${name} 已停用`);
  else setPrinterState("idle", `${name} 就绪`);
}

function renderJobs(jobs) {
  $("#jobs-empty").hidden = jobs.length > 0;
  $("#clear-done").hidden = !jobs.some((j) => !ACTIVE.has(j.status));
  const html = jobs.map((j) => {
    const s = STATUS[j.status] || STATUS.waiting;
    const action = ACTIVE.has(j.status)
      ? `<button type="button" class="icon-btn" data-cancel="${j.id}" aria-label="取消打印 ${esc(j.name)}" title="取消">${icon("i-x")}</button>`
      : "";
    return `
    <li class="job" data-status="${j.status}">
      ${ftile(j.kind)}
      <div class="fname">
        <b title="${esc(j.name)}">${esc(j.name)}</b>
        <div class="meta">
          <span class="state">${icon(s.icon, s.spin ? "ic spin" : "ic")}${s.text}</span>
          <span>${j.copies > 1 ? j.copies + " 份，" : ""}${ago(j.created)}</span>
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
  try { await api(`/api/jobs/${b.dataset.cancel}/cancel`, { method: "POST" }); toast("已取消"); }
  catch (err) { toast(err.message); b.disabled = false; }
  poll();
});
$("#clear-done").addEventListener("click", async () => {
  await api("/api/jobs/clear", { method: "POST" }).catch(() => {});
  poll();
});
document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("#view-main").hidden) poll(); });

boot();
