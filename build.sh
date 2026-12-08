#!/usr/bin/env bash
# 生成单文件安装包 dist/pi-print-setup.sh（改完代码后重新运行一次即可）
#   ./build.sh
# 产物可以单独拷到树莓派上运行：bash pi-print-setup.sh [--no-office]
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="$ROOT/dist/pi-print-setup.sh"
FILES=(app.py install.sh pi-print.service fonts-zh.conf README.md static)

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
mkdir "$STAGE/pi-print"
for f in "${FILES[@]}"; do cp -R "$ROOT/$f" "$STAGE/pi-print/"; done
find "$STAGE" \( -name .DS_Store -o -name __pycache__ -o -name '*.pyc' \) -prune -exec rm -rf {} +

# macOS 自带的 bsdtar 会夹带扩展属性和 ._ 文件，Linux 上解压会报警告
TAR_EXTRA=()
if tar --version 2>/dev/null | grep -q bsdtar; then
  TAR_EXTRA=(--no-xattrs --no-mac-metadata)
fi

mkdir -p "$ROOT/dist"
{
  cat <<'HEADER'
#!/usr/bin/env bash
# 打印站 Pi Print —— 单文件安装包（由 build.sh 生成，不要手动修改）
# 用法：在树莓派上运行  bash pi-print-setup.sh            完整安装
#                       bash pi-print-setup.sh --no-office  精简安装
# 会在当前目录解出 pi-print/ 文件夹，然后执行其中的 install.sh。
set -euo pipefail
echo "==> 解压到 $(pwd)/pi-print"
sed '1,/^__PAYLOAD__$/d' "$0" | base64 -d | tar xz
cd pi-print
chmod +x install.sh
sudo ./install.sh "$@"
exit 0
__PAYLOAD__
HEADER
  # 单独用 gzip 压缩：bsdtar -z 会在末尾补零，GNU tar 解压时会报错退出
  (cd "$STAGE" && COPYFILE_DISABLE=1 tar "${TAR_EXTRA[@]}" -cf - pi-print) | gzip -9n | base64 | fold -w 76
} > "$OUT.tmp"
mv "$OUT.tmp" "$OUT"
chmod +x "$OUT"

# 自检：解出来必须和源码一致
CHECK="$(mktemp -d)"
trap 'rm -rf "$STAGE" "$CHECK"' EXIT
sed '1,/^__PAYLOAD__$/d' "$OUT" | base64 -d | tar xz -C "$CHECK"
diff -r "$STAGE/pi-print" "$CHECK/pi-print" >/dev/null || { echo "自检失败：安装包内容和源码不一致" >&2; exit 1; }

echo "已生成 ${OUT}（$(wc -c < "$OUT" | tr -d ' ') 字节）"
