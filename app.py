#!/usr/bin/env python3
"""
Pi Print —— 局域网网页打印服务
上传文件 → (Office 文档先转 PDF) → lp 提交给 CUPS → 打印机出纸

配置（环境变量，安装脚本会写到 /etc/pi-print.env）：
  PRINT_PORT      监听端口，默认 8080
  PRINT_PIN       访问 PIN 码，留空则不需要
  PRINT_DATA_DIR  临时文件目录，默认 /var/lib/pi-print
  PRINT_MAX_MB    单个文件上限（MB），默认 500；一次选多少个文件不限
  PRINT_NAME      页面上显示的名称；不设置时按页面语言显示“打印站”或 “Print Station”
  PRINT_PAPER     纸张：A4 / Letter / Legal，默认 A4；留空则用打印机自己的默认纸张
"""
import hmac
import os
import re
import secrets
import shutil
import subprocess
import tempfile
import threading
import time
import uuid
import queue
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory, session

BASE = Path(__file__).resolve().parent
DATA = Path(os.environ.get("PRINT_DATA_DIR", "/var/lib/pi-print"))
SPOOL = DATA / "spool"
# 上传过程中 waitress 和 Flask 会把请求体暂存成临时文件。Raspberry Pi OS 13 的 /tmp 在内存里（tmpfs），
# 几百 MB 的文件会直接吃掉内存，所以改放到数据目录（SD 卡）
TMP = DATA / "tmp"
for _d in (SPOOL, TMP):
    _d.mkdir(parents=True, exist_ok=True)
    for _p in _d.iterdir():  # 上次异常退出留下的文件：任务都在内存里，重启后已经没人引用它们
        if _p.is_file():
            _p.unlink(missing_ok=True)
tempfile.tempdir = str(TMP)

MB = 1024 * 1024
PORT = int(os.environ.get("PRINT_PORT", "8080"))
PIN = os.environ.get("PRINT_PIN", "").strip()
MAX_MB = int(os.environ.get("PRINT_MAX_MB", "500"))
DEFAULT_NAME = "打印站"
SITE_NAME = os.environ.get("PRINT_NAME", "").strip()
PAPERS = {"a4": "A4", "letter": "Letter", "legal": "Legal"}  # paps 认识的纸张 → CUPS media 名
PAPER = os.environ.get("PRINT_PAPER", "A4").strip().lower()
if PAPER and PAPER not in PAPERS:
    PAPER = "a4"
TEXT_FONT = "Noto Sans Mono CJK SC 10"  # 等宽中文字体，随 fonts-noto-cjk 安装
KEEP_MINUTES = 30        # 已结束的任务在列表里保留多久
KEEP_FINISHED = 30       # 列表里最多保留多少条已结束的任务
DISK_RESERVE = 200 * MB  # 存文件前至少给系统留这么多空间

DIRECT = {".pdf", ".jpg", ".jpeg", ".png", ".gif", ".tif", ".tiff", ".txt"}
OFFICE = {".doc", ".docx", ".odt", ".rtf", ".xls", ".xlsx", ".ods", ".csv",
          ".ppt", ".pptx", ".odp"}
ALLOWED = DIRECT | OFFICE
TEXTLIKE = {".txt", ".csv"}
FINAL = ("done", "failed", "cancelled")
PAGE_RANGE_RE = re.compile(r"^\d+(-\d+)?(,\d+(-\d+)?)*$")
# C.UTF-8：命令输出保持英文方便解析，同时中文文件名 / 任务名按 UTF-8 传给 CUPS
LC = {**os.environ, "LANG": "C.UTF-8", "LC_ALL": "C.UTF-8"}

app = Flask(__name__, static_folder=None)
# 网页一次只传一个文件，所以整个请求的上限 = 单个文件上限 + 表单字段的余量；文件总数不限
app.config["MAX_CONTENT_LENGTH"] = (MAX_MB + 2) * MB


def _secret_key() -> bytes:
    f = DATA / "secret.key"
    if not f.exists():
        f.write_bytes(secrets.token_bytes(32))
        f.chmod(0o600)
    return f.read_bytes()


app.secret_key = _secret_key()

# ---------------------------------------------------------------- 中英文提示

MSG = {
    "need_pin": ("需要 PIN 码", "PIN required"),
    "bad_pin": ("PIN 码不正确", "Incorrect PIN"),
    "no_files": ("没有收到文件", "No file received"),
    "bad_pages": ("页码格式不对，例如 1-3,5", "Invalid page range. Example: 1-3,5"),
    "no_printer": ("找不到可用的打印机，请先在 CUPS 中添加",
                   "No printer available. Add one in CUPS first."),
    "bad_type": ("不支持的格式：{name}", "Unsupported file type: {name}"),
    "too_big": ("文件太大：单个文件不能超过 {mb} MB",
                "File too large: each file must be {mb} MB or less"),
    "too_big_named": ("“{name}”超过 {mb} MB，无法打印",
                      "\"{name}\" is larger than {mb} MB and can't be printed"),
    "no_space": ("打印服务器存储空间不足，请等前面的任务打印完再试",
                 "The print server is out of storage space. Wait for earlier jobs to finish, then try again."),
    "no_job": ("任务不存在", "Job not found"),
    "no_office": ("没有安装 LibreOffice，无法打印 Office 文档。请先转成 PDF 再上传。",
                  "LibreOffice isn't installed, so Office documents can't be printed. Convert to PDF and upload again."),
    "convert_failed": ("文档转换失败，文件可能已损坏或受密码保护。",
                       "Couldn't convert the document. It may be damaged or password-protected."),
    "text_failed": ("文本排版失败：{detail}", "Couldn't lay out the text file: {detail}"),
    "pdf_password": ("这个 PDF 设置了打开密码，无法打印。请先去掉密码再上传。",
                     "This PDF is password-protected and can't be printed. Remove the password and upload again."),
    "pdf_broken": ("PDF 文件已损坏或不完整，无法打印。请重新导出或重新下载后再试。",
                   "This PDF is damaged or incomplete. Export or download it again, then retry."),
    "submit_failed": ("提交到打印机失败：{detail}", "Couldn't send the file to the printer: {detail}"),
    "cups_retry": ("打印机报告错误，CUPS 会自动重试：{detail}",
                   "The printer reported an error; CUPS will retry automatically: {detail}"),
    "internal": ("处理文件时出错：{detail}", "Error while processing the file: {detail}"),
}


def lang() -> str:
    """网页通过 X-Lang 头告诉服务端当前语言；其他客户端看 Accept-Language，默认中文"""
    v = request.headers.get("X-Lang", "")
    if v in ("zh", "en"):
        return v
    al = request.headers.get("Accept-Language", "")
    return "en" if al and not al.lower().startswith("zh") else "zh"


def tr(key: str, lng: str, **kw) -> str:
    zh, en = MSG[key]
    return (en if lng == "en" else zh).format(**kw)


def err(key: str, code: int, **kw):
    return jsonify(error=tr(key, lang(), **kw)), code


class PrintError(Exception):
    """带消息 key 的错误：存在任务里，显示时再按查看者的语言翻译"""

    def __init__(self, key: str, **kw):
        super().__init__(key)
        self.key, self.kw = key, kw


# ---------------------------------------------------------------- 任务

JOBS: dict[str, dict] = {}
JOBS_LOCK = threading.Lock()
WORK: "queue.Queue[str]" = queue.Queue()


def _public(job: dict, lng: str) -> dict:
    out = {k: job[k] for k in ("id", "name", "kind", "status", "copies", "created", "printer")}
    e = job["error"]
    out["error"] = tr(e[0], lng, **e[1]) if e else None
    return out


def _finish(job: dict, status: str, error: "tuple | None" = None) -> None:
    job["status"] = status
    job["finished"] = time.time()
    if error is not None:
        job["error"] = error


def _kind(ext: str) -> str:
    if ext == ".pdf":
        return "pdf"
    if ext in {".jpg", ".jpeg", ".png", ".gif", ".tif", ".tiff"}:
        return "image"
    if ext in {".doc", ".docx", ".odt", ".rtf"}:
        return "doc"
    if ext in {".xls", ".xlsx", ".ods", ".csv"}:
        return "sheet"
    if ext in {".ppt", ".pptx", ".odp"}:
        return "slides"
    return "text"


def _to_utf8(path: Path) -> None:
    """TXT/CSV 统一转成 UTF-8。Windows 记事本、Excel 导出的中文文件常是 GBK，直接打印会乱码。"""
    raw = path.read_bytes()
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):  # 记事本“Unicode”= UTF-16
        text = raw.decode("utf-16", errors="replace")
    else:
        for enc in ("utf-8-sig", "gb18030"):  # gb18030 兼容 GBK / GB2312
            try:
                text = raw.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        else:
            text = raw.decode("utf-8", errors="replace")
    path.write_bytes(text.encode("utf-8"))


def _convert_to_pdf(src: Path) -> Path:
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        raise PrintError("no_office")
    profile = DATA / "lo-profile"
    cmd = [soffice, "--headless", "--norestore",
           f"-env:UserInstallation=file://{profile}"]
    if src.suffix.lower() == ".csv":
        cmd.append("--infilter=CSV:44,34,76,1")  # 逗号分隔、双引号、76=UTF-8（已由 _to_utf8 转好）
    cmd += ["--convert-to", "pdf", "--outdir", str(src.parent), str(src)]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=900,
                       env={**LC, "HOME": str(DATA)})
    out = src.with_suffix(".pdf")
    if r.returncode != 0 or not out.exists():
        raise PrintError("convert_failed")
    return out


def _text_to_ps(src: Path) -> Path:
    """TXT 交给 paps 排版成 PostScript。
    CUPS 自带的 texttopdf 不会给中文选字体，中文会印成一排方框，长行还会被截断；
    paps 用 Pango 排版，中日韩文字、自动换行都没问题。"""
    paps = shutil.which("paps")
    if not paps:
        return src  # 老安装没有 paps：退回 CUPS 自带转换（英文正常，中文会是方框）
    out = src.with_suffix(".ps")
    with out.open("wb") as fh:
        r = subprocess.run([paps, f"--paper={PAPER or 'a4'}", f"--font={TEXT_FONT}", str(src)],
                           stdout=fh, stderr=subprocess.PIPE, timeout=600, env=LC)
    if r.returncode != 0 or out.stat().st_size == 0:
        raise PrintError("text_failed", detail=r.stderr.decode(errors="replace").strip()[:200])
    return out


def _check_pdf(path: Path) -> None:
    """提交前先用 pdfinfo 检查。有打开密码或已损坏的 PDF 交给 CUPS 后会一直卡在“排队中”反复重试。"""
    pdfinfo = shutil.which("pdfinfo")
    if not pdfinfo:
        return
    r = subprocess.run([pdfinfo, str(path)], capture_output=True, text=True, timeout=300, env=LC)
    if r.returncode == 0:
        return
    if "password" in r.stderr.lower():
        raise PrintError("pdf_password")
    raise PrintError("pdf_broken")


# 各家驱动的“黑白”叫法不一样：ColorModel=Gray / grayscale、BRMonoColor=Mono、CNColorMode=mono……
# 只发标准的 print-color-mode 不一定管用，所以读一下这台打印机驱动实际有哪些选项
COLOR_KEY_RE = re.compile(r"colou?r|mono", re.I)
MONO_RE = re.compile(r"gr[ae]y|mono|black|^k$|^bw$", re.I)
COLOR_RE = re.compile(r"colou?r|rgb|cmy", re.I)
_DRIVER_OPTS: dict[str, tuple[float, list]] = {}


def _color_options(printer: str, mono: bool) -> list[str]:
    now = time.time()
    hit = _DRIVER_OPTS.get(printer)
    if not hit or now - hit[0] > 300:
        found = []
        for line in (_run("lpoptions", "-p", printer, "-l") or "").splitlines():
            m = re.match(r"([^/:\s]+)(?:/[^:]*)?:\s*(.*)", line)  # “ColorModel/Color: *RGB Gray”
            if not m or not COLOR_KEY_RE.search(m.group(1)):
                continue
            choices = m.group(2).split()
            default = next((c[1:] for c in choices if c.startswith("*")), "")
            found.append((m.group(1), default, [c.lstrip("*") for c in choices]))
        hit = _DRIVER_OPTS[printer] = (now, found)
    out = []
    for key, default, choices in hit[1]:
        if mono:
            pick = next((c for c in choices if MONO_RE.search(c)), None)
        elif MONO_RE.search(default):  # 驱动默认是黑白才切回彩色；否则保持驱动默认（比如 Auto）
            pick = next((c for c in choices if COLOR_RE.search(c) and not MONO_RE.search(c)), None)
        else:
            pick = None
        if pick:
            out += ["-o", f"{key}={pick}"]
    return out


def _submit(job: dict, path: Path) -> str:
    cmd = ["lp", "-n", str(job["copies"]), "-t", job["name"]]
    if job["printer"]:
        cmd += ["-d", job["printer"]]
    opts = job["options"]
    cmd += ["-o", "sides=two-sided-long-edge" if opts["duplex"] else "sides=one-sided"]
    driver = _color_options(job["printer"], opts["mono"]) if job["printer"] else []
    if opts["mono"]:
        cmd += ["-o", "print-color-mode=monochrome"] + (driver or ["-o", "ColorModel=Gray"])
    else:
        # 明确要彩色：有的打印队列默认是黑白，什么都不传就会被印成黑白；黑白打印机会自动忽略这一项
        cmd += ["-o", "print-color-mode=color"] + driver
    if opts["pages"]:
        cmd += ["-o", f"page-ranges={opts['pages']}"]
    if PAPER:
        cmd += ["-o", f"media={PAPERS[PAPER]}"]  # 不指定时有的打印队列默认 Letter，A4 文档会被缩小
    if job["kind"] == "image":
        cmd += ["-o", "fit-to-page"]
    cmd.append(str(path))
    # 大文件要整份复制进 CUPS 的队列，SD 卡上几百 MB 可能要一两分钟
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=600, env=LC)
    m = re.search(r"request id is (\S+)", r.stdout)
    if r.returncode != 0 or not m:
        raise PrintError("submit_failed", detail=((r.stderr or r.stdout).strip() or "lp")[:200])
    return m.group(1)


def worker():
    while True:
        jid = WORK.get()
        with JOBS_LOCK:
            job = JOBS.get(jid)
        if not job:
            continue
        src: Path = job["_path"]
        try:
            if job["status"] == "cancelled":
                continue  # 排队时就被取消了；finally 里照样删掉上传的文件
            path = src
            ext = src.suffix.lower()
            if ext in TEXTLIKE:
                _to_utf8(src)
            if ext == ".txt":
                path = _text_to_ps(src)
            elif ext == ".pdf":
                _check_pdf(src)
            elif ext in OFFICE:
                job["status"] = "converting"
                path = _convert_to_pdf(src)
            if job["status"] == "cancelled":
                continue
            cups_id = _submit(job, path)
            with JOBS_LOCK:
                job["cups_id"] = cups_id
                cancelled = job["status"] == "cancelled"
                if not cancelled:
                    job["status"] = "queued"
            if cancelled:  # 提交过程中被取消：cancel() 那时还拿不到 cups_id
                _run("cancel", cups_id)
        except PrintError as e:
            _finish(job, "failed", (e.key, e.kw))
        except Exception as e:  # noqa: BLE001
            _finish(job, "failed", ("internal", {"detail": str(e)[:200]}))
        finally:
            # lp 已经把文件复制进 CUPS 的队列，本地副本可以立刻删掉
            for p in src.parent.glob(src.stem + ".*"):
                p.unlink(missing_ok=True)


threading.Thread(target=worker, daemon=True).start()

# ---------------------------------------------------------------- CUPS 状态


def _run(*cmd: str, check: bool = False) -> "str | None":
    """运行命令返回 stdout；check=True 时命令失败返回 None（区分“没有输出”和“CUPS 连不上”）"""
    try:
        r = subprocess.run(cmd, capture_output=True, text=True,
                           timeout=10, env=LC)
    except (OSError, subprocess.TimeoutExpired):
        return None if check else ""
    if check and r.returncode != 0 and r.stderr.strip():
        return None
    return r.stdout


def printers() -> dict:
    out = _run("lpstat", "-p", "-d")
    items, default = [], None
    for line in out.splitlines():
        # 打印机名可以带点，例如 “now printing Office.HP-12.  enabled since …”
        m = re.match(r"printer (\S+) (?:is (idle)|now (printing) (\S+)\.(?:\s|$)|(disabled))", line)
        if m:
            state = m.group(2) or m.group(3) or m.group(5)
            items.append({"name": m.group(1), "state": state,
                          "job": m.group(4)})
        m = re.match(r"system default destination: (\S+)", line)
        if m:
            default = m.group(1)
    if not default and items:
        default = items[0]["name"]
    return {"printers": items, "default": default}


def _prune(now: float) -> None:
    """已结束的任务：超过 KEEP_MINUTES 分钟自动从列表移除，最多留 KEEP_FINISHED 条（调用方持锁）"""
    finished = sorted((j for j in JOBS.values() if j["status"] in FINAL),
                      key=lambda j: j.get("finished", j["created"]))
    for i, j in enumerate(finished):
        old = now - j.get("finished", j["created"]) > KEEP_MINUTES * 60
        if old or i < len(finished) - KEEP_FINISHED:
            JOBS.pop(j["id"], None)


def refresh_jobs(pinfo: dict):
    now = time.time()
    out = _run("lpstat", "-l", "-W", "not-completed", "-o", check=True)
    if out is None:  # CUPS 暂时连不上：保持原状态，别把排队中的任务误判成“已打印”
        with JOBS_LOCK:
            _prune(now)
        return
    # -l 的格式：任务行顶格，下面缩进的 “Status: …” / “Alerts: …” 属于这个任务
    active: dict[str, dict] = {}
    cur = None
    for line in out.splitlines():
        if not line.strip():
            continue
        if not line[0].isspace():
            cur = active.setdefault(line.split()[0], {})
        elif cur is not None and ":" in line:
            k, v = line.strip().split(":", 1)
            cur[k.strip().lower()] = v.strip()
    printing = {p["job"] for p in pinfo["printers"] if p["job"]}
    with JOBS_LOCK:
        for job in JOBS.values():
            cid = job.get("cups_id")
            if job["status"] in ("queued", "printing") and cid:
                if cid in printing:
                    job["status"] = "printing"
                elif cid in active:
                    job["status"] = "queued"
                    info = active[cid]
                    # 打印机端出错（比如缺纸、USB 断开、文件处理失败），CUPS 会过一会儿重试；
                    # 不自动取消，但把原因显示出来，免得一直“排队中”却看不出为什么
                    if "error" in info.get("alerts", "") and info.get("status"):
                        job["error"] = ("cups_retry", {"detail": info["status"][:200]})
                    else:
                        job["error"] = None
                else:
                    job["error"] = None  # 之前的重试提示已经过时
                    _finish(job, "done")
        _prune(now)

# ---------------------------------------------------------------- 鉴权


def authed() -> bool:
    return not PIN or session.get("ok") is True


@app.before_request
def guard():
    if request.path.startswith("/api/") and request.path not in ("/api/login", "/api/info"):
        if not authed():
            return err("need_pin", 401)
    return None


@app.post("/api/login")
def login():
    pin = str((request.get_json(silent=True) or {}).get("pin", ""))
    if PIN and hmac.compare_digest(pin.encode(), PIN.encode()):
        session["ok"] = True
        session.permanent = True
        return jsonify(ok=True)
    time.sleep(1)  # 拖慢暴力尝试
    return err("bad_pin", 403)


@app.get("/api/info")
def info():
    return jsonify(
        # 没自定义名称时返回空，页面按当前语言显示默认名
        name="" if SITE_NAME in ("", DEFAULT_NAME) else SITE_NAME,
        needPin=bool(PIN), authed=authed(),
        maxMb=MAX_MB, accept=sorted(ALLOWED),
        office=bool(shutil.which("soffice") or shutil.which("libreoffice")),
        paper=PAPERS.get(PAPER, ""), keepMinutes=KEEP_MINUTES)

# ---------------------------------------------------------------- API


@app.get("/api/status")
def status():
    pinfo = printers()
    refresh_jobs(pinfo)
    lng = lang()
    with JOBS_LOCK:
        jobs = sorted((_public(j, lng) for j in JOBS.values()),
                      key=lambda j: j["created"], reverse=True)
    return jsonify(**pinfo, jobs=jobs)


def _upload_size(up) -> int:
    s = up.stream
    pos = s.tell()
    s.seek(0, os.SEEK_END)
    n = s.tell()
    s.seek(pos)
    return n


@app.post("/api/print")
def submit():
    files = request.files.getlist("files")
    if not files:
        return err("no_files", 400)
    f = request.form
    try:
        copies = max(1, min(99, int(f.get("copies", 1))))
    except ValueError:
        copies = 1
    pages = re.sub(r"\s+", "", f.get("pages", "")).replace("，", ",")
    if pages and not PAGE_RANGE_RE.match(pages):
        return err("bad_pages", 400)
    pinfo = printers()
    names = {p["name"] for p in pinfo["printers"]}
    printer = f.get("printer") or pinfo["default"]
    if not printer or printer not in names:
        return err("no_printer", 400)

    # 先整批检查，避免前几个文件已经开打、后面一个又被拒
    need = 0
    for up in files:
        name = Path(up.filename or "file").name
        if Path(name).suffix.lower() not in ALLOWED:
            return err("bad_type", 400, name=name)
        size = _upload_size(up)
        if size > MAX_MB * MB:
            return err("too_big_named", 413, name=name, mb=MAX_MB)
        need += size * 2  # 存一份到 spool，lp 再复制一份进 CUPS 队列
    if shutil.disk_usage(SPOOL).free < need + DISK_RESERVE:
        return err("no_space", 507)

    created = []
    lng = lang()
    for up in files:
        name = Path(up.filename or "file").name
        ext = Path(name).suffix.lower()
        jid = uuid.uuid4().hex[:12]
        path = SPOOL / f"{jid}{ext}"  # 不使用原文件名落盘
        up.save(path)
        job = {"id": jid, "name": name[:120], "kind": _kind(ext),
               "status": "waiting", "error": None, "copies": copies,
               "created": time.time(), "printer": printer, "cups_id": None,
               "_path": path,
               "options": {"duplex": f.get("duplex") == "1",
                           "mono": f.get("mono") == "1",
                           "pages": pages}}
        with JOBS_LOCK:
            JOBS[jid] = job
        WORK.put(jid)
        created.append(_public(job, lng))
    return jsonify(jobs=created)


@app.post("/api/jobs/<jid>/cancel")
def cancel(jid):
    with JOBS_LOCK:
        job = JOBS.get(jid)
        if not job:
            return err("no_job", 404)
        if job["status"] in FINAL:
            return jsonify(ok=True)
        # 和 worker 在同一把锁里读 cups_id / 改状态：要么这里取消，要么 worker 提交后发现已取消再撤回
        cups_id = job.get("cups_id")
        _finish(job, "cancelled")
    if cups_id:
        _run("cancel", cups_id)
    return jsonify(ok=True)


@app.post("/api/jobs/clear")
def clear():
    with JOBS_LOCK:
        for jid in [k for k, j in JOBS.items() if j["status"] in FINAL]:
            JOBS.pop(jid)
    return jsonify(ok=True)


@app.errorhandler(413)
def too_big(_):
    return err("too_big", 413, mb=MAX_MB)

# ---------------------------------------------------------------- 静态页面


@app.get("/")
def index():
    return send_from_directory(BASE / "static", "index.html")


@app.get("/<path:p>")
def static_files(p):
    return send_from_directory(BASE / "static", p)


if __name__ == "__main__":
    try:
        from waitress import serve
        print(f"Pi Print 运行在 http://0.0.0.0:{PORT}")
        # waitress 默认整个请求最多 1 GB；跟着单文件上限走，留一点余量
        serve(app, host="0.0.0.0", port=PORT, threads=8,
              max_request_body_size=(MAX_MB + 8) * MB)
    except ImportError:
        app.run(host="0.0.0.0", port=PORT, threaded=True)
