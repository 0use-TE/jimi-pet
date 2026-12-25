# 基米桌宠

用我家猫「基米」做的像素风桌宠。先做网页版，之后再用 Tauri 放到桌面上。

在线玩桌宠：<https://0use.net/jimi-pet/pet/>

在线看表情：<https://0use.net/jimi-pet/>

![基米的全部表情](docs/faces.png)

## 现在有什么

- `art/stand.png`：站姿本体
- `art/head.png`：头部底图，所有表情都从它生成
- `faces/`：36 个表情，都是 132×128 的透明底 PNG，位置对齐，可以直接互相切换
- `tools/faces.py`：生成表情的脚本，同时生成网页用的清单 `faces/faces.json`
- `pet/`：网页桌宠，直接打开 `pet/index.html` 就能玩：喂小鱼干、摸头、用蝴蝶逗它，36 个表情都能做。`pet.js` 是猫的动作，`care.js` 是肚子、心情、亲密度和作息
- `tools/anim.py`、`tools/pack.py`：生成动画、打包给桌宠用
- `index.html`：表情展示页，推送到 `main` 后由 GitHub Actions 自动部署到 Pages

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

改了动画后运行 `python3 tools/pack.py` 重新打包。

## 还没做

- Tauri 桌面版

## 素材说明

站姿和头部底图由一张像素画参考图还原而来。
