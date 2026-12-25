# 基米桌宠

用我家猫「基米」做的像素风桌宠。先做网页版，之后再用 Tauri 放到桌面上。

在线玩桌宠：<https://0use.net/jimi-pet/>

在线看表情：<https://0use.net/jimi-pet/faces/>

![基米的全部表情](docs/faces.png)

## 现在有什么

- `art/stand.png`：站姿本体
- `art/sleep.png`：蜷着睡觉的图，横着 4 格是呼吸，由 `tools/sleep.py` 用站姿原图拼成（多需要一个 scipy）
- `art/pounce.png`：扑着跑的图，横着 12 格，由 `tools/pounce.py` 生成（同样需要 scipy）
- `art/held.png`：被拎起来的图，横着 10 格，两种表情各 5 个晃动角度，由 `tools/held.py` 生成（同样需要 scipy）
- `art/head.png`：头部底图，所有表情都从它生成
- `faces/`：36 个表情，都是 132×128 的透明底 PNG，位置对齐，可以直接互相切换
- `tools/faces.py`：生成表情的脚本，同时生成网页用的清单 `faces/faces.json`
- `index.html`：首页，一个模拟的电脑桌面，直接打开就能玩，推送到 `main` 后由 GitHub Actions 自动部署到 Pages。右键基米（手机上长按）打开菜单
- `pet/`：桌宠的代码和图。`pet.js` 是猫的动作，`care.js` 是肚子、心情、亲密度和作息，`food.js` 是能买的吃的，`things.js` 是家具和纪念品的图，`home.js` 是猫窝、纸箱和毛线球，`sound.js` 是声音，录音在 `pet/sounds/`，`hunt.js` 是抓老鼠小游戏，`desktop.js` 是桌面和菜单
- `tools/hat.py`：圣诞帽，并找出每一格里头的位置，由 `tools/pack.py` 调用
- `tools/anim.py`、`tools/run.py`、`tools/pack.py`：生成动画、生成小跑、打包给桌宠用
- `faces/index.html`：表情展示页，可以下载图片

放大显示时请用最近邻缩放（CSS：`image-rendering: pixelated`），否则像素会糊。

## 表情列表

| 分类 | 表情和文件名 |
| --- | --- |
| 日常 | 平静 `normal`、好奇 `big`、不爽 `sulk`、无语 `speechless`、斜眼看你 `sideeye`、好困 `drowsy` |
| 开心 | 舒服 `happy`、大笑 `laugh`、惊喜 `excited`、星星眼 `star`、爱心眼 `heart`、眨眼 `wink`、得意 `smug`、害羞 `shy` |
| 难过 | 委屈 `pity`、泪汪汪 `teary`、大哭 `cry`、尴尬 `awkward` |
| 炸毛 | 生气 `angry`、哈气 `hiss`、吓到 `shock`、晕了 `dizzy`、疑惑 `confused` |
| 吃喝玩睡 | 喵 `meow`、馋了 `lick`、略略略 `bleh`、叼小鱼干 `fish`、嚼嚼嚼 `chew`、打哈欠 `yawn`、睡着 `sleep`、睡出泡泡 `bubble`、装酷 `shades` |
| 看方向 | 看左边 `left`、看右边 `right`、看上面 `up`、看下面 `down` |

## 重新生成

需要 Python 3、numpy、Pillow，总览图上的文字用到 Noto Sans CJK 字体。

```bash
python3 tools/faces.py
```

加新表情：在 `tools/faces.py` 的表情表里照着写一个函数，再跑一遍。

## 把桌宠放进别的网页

把 `pet/` 里的 `sprites.js`、`pet.js` 和 `sprites/` 拷过去：

```html
<script src="pet/sprites.js"></script>
<script src="pet/pet.js"></script>
<script>createJimi({ base: 'pet/' })</script>
```

大小用 `size` 调，比如 `createJimi({ base: 'pet/', size: .8 })`。1 是图的原始大小，默认 0.6。

想要右键菜单，就传一个 `onMenu` 函数，右键或长按时会调用它。菜单的写法可以参考 `pet/desktop.js`。

改了动画后运行 `python3 tools/pack.py` 重新打包。

## 还没做

- Tauri 桌面版

## 素材说明

猫叫和呼噜都是真猫的录音，来自维基共享资源：

- `pet/sounds/meow1.mp3`：[Meow.ogg](https://commons.wikimedia.org/wiki/File:Meow.ogg)，作者 Dcrosby（英文维基百科），[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)，剪短、降噪、调了音量
- `pet/sounds/meow2.mp3` 到 `meow6.mp3`：[Felis silvestris catus meows.ogg](https://commons.wikimedia.org/wiki/File:Felis_silvestris_catus_meows.ogg)，作者 Tobias Puderer，[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)，剪成五声、调了音量
- `pet/sounds/purr.mp3`：[Purring cat.oga](https://commons.wikimedia.org/wiki/File:Purring_cat.oga)，作者 Mysid，公有领域

`meow1.mp3` 到 `meow6.mp3` 同样按 CC BY-SA 3.0 提供。

站姿和头部底图由一张像素画参考图还原而来。
