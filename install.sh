#!/usr/bin/env bash
# Pi Print 一键安装
#   sudo ./install.sh              完整安装（含 LibreOffice，可打印 Word/Excel/PPT）
#   sudo ./install.sh --no-office  精简安装（只打印 PDF、图片、TXT，省约 300MB 空间）
# 重复运行即为升级，不会覆盖 /etc/pi-print.env 里的设置。
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "请用 sudo 运行：sudo ./install.sh" >&2
  exit 1
fi

OFFICE=1
[[ "${1:-}" == "--no-office" ]] && OFFICE=0
SRC="$(cd "$(dirname "$0")" && pwd)"

echo "==> 安装 CUPS、Python 依赖和中文字体"
apt-get update
# fonts-noto-cjk：打印中文 TXT、转换中文 Office 文档都要用，没有它中文会变成方框
# paps：把 TXT 排版成 PostScript。CUPS 自带的文本转换不支持中文（会印成方框），所以由它来做
# fontconfig：提供 fc-cache，最小化系统（Lite 版）默认没有
apt-get install -y cups ipp-usb python3-flask python3-waitress fonts-noto-cjk fontconfig paps

if [[ $OFFICE -eq 1 ]]; then
  echo "==> 安装 LibreOffice（用于把 Office 文档转成 PDF，需要几分钟）"
  apt-get install -y --no-install-recommends \
    libreoffice-core libreoffice-writer libreoffice-calc libreoffice-impress
fi

echo "==> 配置中文字体替换（宋体、微软雅黑等 → 思源 Noto CJK）"
install -m 644 "$SRC/fonts-zh.conf" /etc/fonts/conf.d/64-pi-print-zh.conf
fc-cache -f >/dev/null

echo "==> 创建服务用户 piprint"
id piprint &>/dev/null || useradd --system --home /var/lib/pi-print --shell /usr/sbin/nologin piprint
install -d -o piprint -g piprint -m 750 /var/lib/pi-print

echo "==> 复制程序到 /opt/pi-print"
rm -rf /opt/pi-print
install -d /opt/pi-print
cp -r "$SRC/app.py" "$SRC/static" /opt/pi-print/
chmod -R a+rX /opt/pi-print

if [[ ! -f /etc/pi-print.env ]]; then
  echo "==> 写入默认配置 /etc/pi-print.env"
  cat > /etc/pi-print.env <<'EOF'
# 修改后执行：sudo systemctl restart pi-print
PRINT_PORT=8080
# 访问 PIN 码，留空表示不需要
PRINT_PIN=
# 页面标题；留空则按页面语言显示“打印站”或“Print Station”
PRINT_NAME=
# 单个文件上限（MB）；一次选多少个文件不限
PRINT_MAX_MB=500
# 纸张：A4 / Letter / Legal；留空则用打印机自己的默认纸张
PRINT_PAPER=A4
EOF
  chmod 640 /etc/pi-print.env
  chgrp piprint /etc/pi-print.env
fi

echo "==> 注册并启动 systemd 服务"
install -m 644 "$SRC/pi-print.service" /etc/systemd/system/pi-print.service
systemctl daemon-reload
systemctl enable --now cups

echo "==> 设置 CUPS：打印完成后立即删除文件"
# CUPS 默认把打印过的文件再保留一天（PreserveJobFiles 86400），大文件很快会占满 SD 卡
if ! cupsctl PreserveJobFiles=No; then
  echo "（警告：没能修改 CUPS 设置，打印过的文件可能会保留一天。可手动在 /etc/cups/cupsd.conf 加一行 PreserveJobFiles No）" >&2
fi
systemctl enable pi-print
systemctl restart pi-print

PORT=$(grep -E '^PRINT_PORT=' /etc/pi-print.env | cut -d= -f2)
IP=$(hostname -I | awk '{print $1}')
SUFFIX=":${PORT}"; [[ "$PORT" == "80" ]] && SUFFIX=""
echo
echo "安装完成。"
echo "  打印页面：http://${IP}${SUFFIX}   或   http://$(hostname).local${SUFFIX}"
echo
if ! lpstat -p &>/dev/null || [[ -z "$(lpstat -p 2>/dev/null)" ]]; then
  echo "还没有添加打印机。请在树莓派的浏览器打开 http://localhost:631 → Administration → Add Printer，"
  echo "或参考 README 里的“添加打印机”一节。"
fi
