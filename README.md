<p align="center">
  <img src="art/stand.png" width="120" alt="翘着尾巴的基米">
</p>
<h1 align="center">基米桌宠</h1>
<p align="center">一只会趴在任务栏上打盹、追蝴蝶，也会陪你专注 25 分钟的像素猫。</p>
<p align="center">
  <a href="https://0use.net/jimi-pet/"><strong>在线试玩</strong></a> ·
  <a href="https://github.com/0use-TE/jimi-pet/releases/download/v1.0.1/Jimi-1.0.1-setup.exe"><strong>下载 Windows 版</strong></a> ·
  <a href="https://0use.net/jimi-pet/embed/">接入网站</a> ·
  <a href="https://0use.net/jimi-pet/faces/">表情册</a>
</p>

**单宠版归档**　v1.0.1 是本仓库的最后一个版本。现有安装包、独立网页挂件和存档格式保留。基米与扣嘚的双宠开发移到 [Ouse Pets](https://github.com/0use-TE/ouse-pets)。

## 下载 v1.0.1

| 版本 | 下载 | 怎么打开 |
| --- | --- | --- |
| Windows x64 安装版 | [安装程序](https://github.com/0use-TE/jimi-pet/releases/download/v1.0.1/Jimi-1.0.1-setup.exe) | 运行安装程序，装到当前用户 |
| Windows x64 便携版 | [便携 ZIP](https://github.com/0use-TE/jimi-pet/releases/download/v1.0.1/Jimi-1.0.1-portable.zip) | 解压后双击 `Jimi.exe` |
| 浏览器离线版 | [离线 ZIP](https://github.com/0use-TE/jimi-pet/releases/download/v1.0.1/Jimi-1.0.1-offline.zip) | 解压后用浏览器打开 `基米桌宠.html` |

Windows 版需要 Microsoft Edge WebView2。如果电脑上还没有这个运行时，请联网使用安装版。程序和安装包均未签名。

[发布说明与全部文件](https://github.com/0use-TE/jimi-pet/releases/tag/v1.0.1) · [SHA-256 校验值](https://github.com/0use-TE/jimi-pet/releases/download/v1.0.1/SHA256SUMS.txt) · [Windows 使用说明](windows/README.md)

## 和基米玩

右键基米打开菜单，手机上长按。第一次见面会有 **5 条小鱼干**。打开「基米小铺」挑食物，选中就能预览效果，点「喂食」才扣鱼。

<p align="center">
  <img src="docs/Windows小铺.png" alt="无边框小铺，选中小鱼干后预览饱腹、心情和亲密度" width="66%">
  &nbsp;
  <img src="docs/Windows托盘.png" alt="Windows 托盘右键菜单，含余额、鼠标穿透、开机启动和存档" width="23.5%">
</p>

- **赚鱼**　每天第一次摸头得 1 条，逗蝴蝶满 20 秒得 2 条。去「赚鱼」页，等 [池塘里的鱼游进金框](docs/池塘捞鱼.png) 再收网。
- **陪伴**　在「动作」里开启专注或猫叫。基米平时会自己散步、打盹，声音默认关闭。
- **拎起**　每次随机出现原版、踩空气或抱爪，连续两次不重复。拖动时随手势轻摆，松开后收爪站稳。[并排看三种动作](https://0use.net/jimi-pet/tools/held.html)
- **桌面**　拖动基米给它换个位置。右键 Windows 托盘猫头像可切换置顶、鼠标穿透和开机启动，也能找回藏起来的基米。
- **换设备**　网页版和离线版右键桌面空白处选「存档」，Windows 版右键托盘猫头像。先导出 JSON，再到另一端导入。进度保存在本地，导入会覆盖当前进度，便签不会随存档迁移。

[全部玩法和奖励](docs/基米桌宠设计.md#养成) · [36 个表情](docs/faces.png)

## 把基米放到你的网站

把这一行放在网页的 `</body>` 前，图片和声音已经打包在脚本里。

```html
<script defer src="https://0use.net/jimi-pet/embed/jimi.js"></script>
```

挂件默认静音，用 Shadow DOM 隔离样式。访客的进度保存在浏览器本地，各网站独立存档。在线脚本会随版本更新，固定版本可以选 [自托管 ZIP](https://github.com/0use-TE/jimi-pet/releases/download/v1.0.1/jimi-web-1.0.1.zip) 或 [模块包](https://github.com/0use-TE/jimi-pet/releases/download/v1.0.1/jimi-pet-web-1.0.1.tgz)。

```bash
npm install https://0use.net/jimi-pet/embed/jimi-pet-web-1.0.1.tgz
```

```js
import { mount } from 'jimi-pet-web';

const jimi = mount({ size: 0.6, bottom: 12 });
// 组件卸载时调用 jimi.destroy()
```

[体验挂件](https://0use.net/jimi-pet/embed/) · [参数、模块和卸载示例](embed/README.md)

## 本地开发

克隆仓库后，双击根目录的 [index.html](index.html) 就能玩网页版。构建 Windows 桌宠或网页挂件前先运行 `npm ci`。

| 命令 | 用途 |
| --- | --- |
| `npm run dev:win` | 启动 Windows 开发版 |
| `npm run build:win` | 构建 Windows 便携程序和安装包 |
| `npm run build:embed` | 构建挂件脚本、演示页、ZIP 和模块包 |
| `npm run build:release` | 在 Windows x64 生成全部发布附件和校验文件 |

[开发指南与测试](docs/开发指南.md) · [本地跑步预览](tools/preview.html) · [设计笔记](docs/基米桌宠设计.md)

## 素材说明

猫叫和呼噜都是真猫的录音，来自维基共享资源：

- `pet/sounds/meow1.mp3`：[Meow.ogg](https://commons.wikimedia.org/wiki/File:Meow.ogg)，作者 Dcrosby（英文维基百科），[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)，剪短、降噪、调了音量
- `pet/sounds/meow2.mp3` 到 `meow6.mp3`：[Felis silvestris catus meows.ogg](https://commons.wikimedia.org/wiki/File:Felis_silvestris_catus_meows.ogg)，作者 Tobias Puderer，[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)，剪成五声、调了音量
- `pet/sounds/purr.mp3`：[Purring cat.oga](https://commons.wikimedia.org/wiki/File:Purring_cat.oga)，作者 Mysid，公有领域

`meow1.mp3` 到 `meow6.mp3` 同样按 CC BY-SA 3.0 提供。

站姿和头部底图由一张像素画参考图还原而来。
