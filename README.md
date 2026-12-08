# 打印站 Pi Print

在树莓派上运行的局域网网页打印服务。同一个 Wi-Fi 下的人用手机或电脑打开网页，上传文件，接在树莓派上的打印机就会自动打印。

- 支持 PDF、图片（JPG/PNG/GIF/TIFF）、TXT；安装 LibreOffice 后还支持 Word、Excel、PPT（以及 ODT/ODS/ODP/RTF/CSV）
- 可以设置份数、单/双面、彩色/黑白、页码范围，有多台打印机时还能选择打印机
- 打印队列实时刷新，可以取消任务；有打开密码或已损坏的 PDF 会直接提示原因，不会卡在队列里
- 可选 PIN 码
- 支持“添加到主屏幕”，在手机上像 App 一样使用
- 页面会跟随系统的深色模式
- 完整支持中文：中文文件名、GBK 编码的 TXT/CSV、使用宋体或微软雅黑的 Office 文档都能正常打印（见下文“中文支持”）

## 安装

两种方式任选其一，最后都会执行 `install.sh`。

**方式一：拷整个文件夹**

```bash
scp -r pi-print 用户名@raspberrypi.local:~
ssh 用户名@raspberrypi.local
cd pi-print
chmod +x install.sh
sudo ./install.sh              # 完整安装
# 或
sudo ./install.sh --no-office  # 不装 LibreOffice，只打印 PDF/图片/TXT
```

**方式二：单文件安装包**

适合用 U 盘或聊天工具只传一个文件的场合。先在电脑上生成安装包：

```bash
./build.sh                     # 生成 dist/pi-print-setup.sh
```

把 `dist/pi-print-setup.sh` 拷到树莓派上运行：

```bash
bash pi-print-setup.sh              # 完整安装
bash pi-print-setup.sh --no-office  # 精简安装
```

它会在当前目录解出 `pi-print/` 文件夹，再自动运行 `sudo ./install.sh`。安装包是生成出来的，**改了代码要重新运行 `./build.sh`**，不要手动编辑它。

装好后，在局域网内打开 `http://raspberrypi.local:8080`（`raspberrypi` 换成你树莓派的主机名，或者用脚本最后显示的 IP 地址）。

两种方式都可以重复运行来升级，`/etc/pi-print.env` 里的设置会保留。

建议使用 Raspberry Pi OS Bookworm 或更新版本。Pi 4/5 体验最好；Pi 3 和 Zero 2 W 也能用，只是转换 Office 文档会比较慢（每个文件十几秒到几十秒）。

## 添加打印机

先确认打印机在树莓派上能正常打印，网页才能用。

1. 用 USB 接上打印机并开机。
2. 在树莓派的浏览器打开 `http://localhost:631` → **Administration** → **Add Printer**，用树莓派的系统账号登录。
   - 想在别的电脑上操作 CUPS 后台，可以先运行 `sudo cupsctl --remote-admin`，然后在那台电脑打开 `https://树莓派IP:631`。
3. 选择驱动：
   - 列表里出现 **IPP Everywhere** 或 **driverless** 就选它，新打印机大多支持。
   - HP：`sudo apt install hplip`
   - 爱普生、佳能喷墨：`sudo apt install printer-driver-gutenprint`
   - 兄弟：官网通常有 ARM 版的 Linux 驱动
4. 运行 `lp /usr/share/cups/data/testprint` 打印测试页，出纸了就说明配好了。

> 少数低价激光打印机（所谓 GDI / host-based 型号）只提供 x86 驱动，在树莓派上可能没法用。购买或接线之前，最好先查一下型号的 Linux ARM 支持情况。

## 中文支持

安装脚本会自动处理以下几项，不需要额外设置：

- **中文字体**：始终安装 `fonts-noto-cjk`（思源黑体 / 宋体）。没有它，TXT 和 Office 文档里的中文会打印成方框。
- **字体替换**：Word、Excel、PPT 里常用的宋体、黑体、仿宋、楷体、微软雅黑、等线、苹方等字体，树莓派上都没有。`fonts-zh.conf` 把它们映射到思源字体，安装在 `/etc/fonts/conf.d/64-pi-print-zh.conf`。排版和 Windows 上不会完全一样（字宽略有差别，可能多出或少一页），但不会缺字。楷体、仿宋没有对应的开源字体，会用思源宋体代替。
- **TXT 排版**：TXT 由 `paps` 排版后再交给打印机。CUPS 自带的文本转换不会给中文选字体，中文会印成一排方框，长行也会被截断；`paps` 能正确排版中日韩文字并自动换行。
- **文本编码**：Windows 记事本和 Excel 导出的中文 TXT/CSV 常是 GBK 编码。服务端会自动识别 UTF-8、GBK/GB18030、UTF-16，统一转成 UTF-8 后再打印。繁体 Big5 编码无法可靠识别，请先另存为 UTF-8。
- **文件名**：中文文件名原样显示在网页和 CUPS 队列里。

> 想让打印出来的 Office 文档和 Windows 上一模一样，最可靠的办法是在电脑上先导出 PDF 再上传。

## 配置

配置文件是 `/etc/pi-print.env`：

| 项 | 说明 | 默认 |
|---|---|---|
| `PRINT_PORT` | 端口。改成 `80` 后访问地址可以不带端口号 | `8080` |
| `PRINT_PIN` | 访问 PIN 码，留空表示不需要 | 空 |
| `PRINT_NAME` | 页面标题 | 打印站 |
| `PRINT_MAX_MB` | 单个文件上限（MB） | `50` |
| `PRINT_PAPER` | 纸张：`A4` / `Letter` / `Legal`。留空则用打印机自己的默认纸张 | `A4` |

改完执行 `sudo systemctl restart pi-print` 生效。

## 常用命令

```bash
sudo systemctl status pi-print     # 查看运行状态
journalctl -u pi-print -f          # 查看日志
lpstat -p -o                       # 打印机状态和队列
cancel -a                          # 清空所有打印任务
```

卸载：

```bash
sudo systemctl disable --now pi-print
sudo rm -rf /opt/pi-print /var/lib/pi-print /etc/pi-print.env /etc/systemd/system/pi-print.service \
            /etc/fonts/conf.d/64-pi-print-zh.conf
sudo userdel piprint
```

## 文件说明

```
app.py               后端（Flask + waitress）
static/index.html    页面和整套 SVG 图标
static/style.css     样式（含深色模式）
static/app.js        前端逻辑
static/favicon.svg   应用图标，icons/ 下是对应的 PNG
fonts-zh.conf        中文字体替换规则（宋体、微软雅黑等 → 思源）
install.sh           在树莓派上安装 / 升级
pi-print.service     systemd 服务
build.sh             生成单文件安装包 dist/pi-print-setup.sh
```

## 安全提示

- 只在局域网内使用。不要在路由器上做端口转发，把它暴露到公网。
- 在宿舍、办公室这类人多的网络里，建议设置 `PRINT_PIN`。
- 上传的文件在提交给 CUPS 后会立即删除，服务端不会保留副本。
