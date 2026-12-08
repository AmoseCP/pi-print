# 打印站 Pi Print

在树莓派上运行的局域网网页打印服务。同一个 Wi-Fi 下的人用手机或电脑打开网页，上传文件，接在树莓派上的打印机就会自动打印。

- 支持 PDF、图片（JPG/PNG/GIF/TIFF）、TXT；安装 LibreOffice 后还支持 Word、Excel、PPT（以及 ODT/ODS/ODP/RTF/CSV）
- 可以设置份数、单/双面、彩色/黑白、页码范围，有多台打印机时还能选择打印机
- 打印队列实时刷新，可以取消任务；有打开密码或已损坏的 PDF 会直接提示原因，不会卡在队列里
- 单个文件不超过 500 MB（可调），一次选多少个文件都行，不限总大小；文件逐个上传，某个失败不影响其他文件
- 打印完自动清理：文件交给打印机后立刻从服务器删除，CUPS 也不保留副本；结束的任务 30 分钟后从列表移除
- 网页右上角可切换中文 / English，页面上有“打印须知”说明各项限制
- 可选 PIN 码（默认关闭，见下文“设置 PIN 码”）
- 支持“添加到主屏幕”，在手机上像 App 一样使用
- 页面会跟随系统的深色模式
- 完整支持中文：中文文件名、GBK 编码的 TXT/CSV、使用宋体或微软雅黑的 Office 文档都能正常打印（见下文“中文支持”）

## 安装

两种方式任选其一，最后都会执行 `install.sh`。

下面命令里有两处要换成你自己的：

- `pi` → 你登录树莓派的**用户名**（用 Raspberry Pi Imager 烧录系统时设置的那个；老系统默认是 `pi`）
- `raspberrypi` → 树莓派的**主机名**（默认是 `raspberrypi`，烧录时可能改过）。不确定的话，直接用树莓派的 IP 地址，可以在路由器后台的设备列表里查到

先确认能登录：`ssh pi@raspberrypi.local`，输入密码后能看到树莓派的命令行提示符，再往下做。

### 方式一：单文件安装包（推荐）

在电脑上进入项目文件夹，生成安装包并传到树莓派：

```bash
cd pi-print
./build.sh                                          # 生成 dist/pi-print-setup.sh
scp dist/pi-print-setup.sh pi@raspberrypi.local:~   # 传到树莓派的主目录
```

登录树莓派运行：

```bash
ssh pi@raspberrypi.local
bash pi-print-setup.sh              # 完整安装
bash pi-print-setup.sh --no-office  # 或：精简安装，只打印 PDF/图片/TXT
```

它会在当前目录解出 `pi-print/` 文件夹，再自动运行 `sudo ./install.sh`（会要求输入树莓派的登录密码）。安装包是生成出来的，**改了代码要重新运行 `./build.sh`**，不要手动编辑它。也适合用 U 盘或聊天工具只传一个文件的场合。

### 方式二：拷整个文件夹

注意要在 `pi-print` 的**上一级目录**运行 `scp`：

```bash
cd pi-print/..                                      # 回到上一级目录
scp -r pi-print pi@raspberrypi.local:~
ssh pi@raspberrypi.local
cd pi-print
chmod +x install.sh
sudo ./install.sh              # 完整安装
# 或
sudo ./install.sh --no-office  # 不装 LibreOffice，只打印 PDF/图片/TXT
```

装好后，在局域网内打开 `http://raspberrypi.local:8080`（`raspberrypi` 换成你树莓派的主机名，或者用脚本最后显示的 IP 地址）。

两种方式都可以重复运行来升级，`/etc/pi-print.env` 里的设置会保留（所以升级后新的默认值不会覆盖你原来的设置，需要的话手动改，见下文“配置”）。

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
| `PRINT_NAME` | 页面标题。留空时按页面语言显示“打印站”或“Print Station” | 空 |
| `PRINT_MAX_MB` | **单个文件**的大小上限（MB）。不限文件个数和总大小 | `500` |
| `PRINT_PAPER` | 纸张：`A4` / `Letter` / `Legal`。留空则用打印机自己的默认纸张 | `A4` |

改完执行 `sudo systemctl restart pi-print` 生效。

例如把单个文件上限改成 500 MB：

```bash
sudo sed -i 's/^PRINT_MAX_MB=.*/PRINT_MAX_MB=500/' /etc/pi-print.env
sudo systemctl restart pi-print
```

**关于大文件：**

- 网页把文件一个一个上传，所以只限制单个文件，不限总大小。服务器每次只需要放得下当前这个文件。
- 处理一个文件时 SD 卡上大约需要它 2～3 倍的空间（上传暂存 + 打印队列，CUPS 打印时再复制一份）。500 MB 的文件大约需要 **1.5 GB 空闲空间**，用 `df -h /` 查看。空间不够时网页会直接提示，不会传到一半失败。
- 暂存文件放在 `/var/lib/pi-print/tmp`，不占内存；服务重启时会清掉残留文件。
- 通过 Wi-Fi 上传几百 MB 需要一两分钟，进度条走完后还要再处理一会儿，页面会显示“上传完成，正在处理…”。

### 打印完自动清理

- 上传的文件在交给 CUPS 后立刻删除；转换产生的中间 PDF 也一样。
- 安装脚本会运行 `cupsctl PreserveJobFiles=No`，让 CUPS 打印完就删掉它自己的副本（CUPS 默认会保留一天）。
- 网页上结束的任务（已完成、失败、已取消）30 分钟后从列表移除，最多保留最近 30 条。

### 设置 PIN 码

PIN 码默认是关闭的，所以打开网页时不会要求输入。要启用：

```bash
sudo sed -i 's/^PRINT_PIN=.*/PRINT_PIN=2468/' /etc/pi-print.env   # 2468 换成你想要的数字
sudo systemctl restart pi-print
curl -s http://127.0.0.1:8080/api/info                          # 看到 "needPin":true 就说明生效了
```

之后每台设备第一次打开网页需要输入 PIN，输对后一个月内不用再输（换浏览器或清除 Cookie 后需要重新输入）。想关掉就把 `PRINT_PIN=` 后面清空再重启。

### 用 nginx 转发到 80 端口

如果树莓派上已经有 nginx 占用 80 端口，保持 `PRINT_PORT=8080`，在 nginx 的 `server` 块里加上：

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    client_max_body_size 510m;        # 比 PRINT_MAX_MB 多 10 MB 左右
    proxy_request_buffering off;      # 边收边转，不在 nginx 再暂存一份
    proxy_send_timeout 600s;
    proxy_read_timeout 600s;
}
```

然后 `sudo nginx -t && sudo systemctl reload nginx`。忘了改 `client_max_body_size` 的话，nginx 会在文件到达打印服务之前就拒绝它（默认只允许 1 MB），网页上会显示上传失败。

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
- 上传的文件在提交给 CUPS 后会立即删除，CUPS 打印完也会删掉它的副本，服务端不保留任何文件。
