# 基米桌宠

基米是一只会散步、打盹、追蝴蝶的像素猫。可在 Windows 桌面上养，在浏览器里玩，也可以一行脚本放到自己的网站上。

[在线玩桌宠](https://0use.net/jimi-pet/) · [网页挂件](https://0use.net/jimi-pet/embed/) · [Windows 使用说明](windows/README.md) · [在线表情册](https://0use.net/jimi-pet/faces/) · [玩法和设计](docs/基米桌宠设计.md) · [本地跑步预览](tools/preview.html)

## 接入你的网站

```html
<script defer src="https://0use.net/jimi-pet/embed/jimi.js"></script>
```

脚本自带图片和声音，默认静音。把它放到网页的 `</body>` 前，右键或长按基米就能打开菜单。挂件使用 Shadow DOM 隔离样式，在接入网站的本地存储中独立保存进度。

- [复制脚本或在线体验](https://0use.net/jimi-pet/embed/) · [下载自托管 ZIP](https://0use.net/jimi-pet/embed/jimi-web-1.0.0.zip)
- 模块项目可用 `npm install https://0use.net/jimi-pet/embed/jimi-pet-web-1.0.0.tgz`，再 `import { mount } from 'jimi-pet-web'`。组件卸载时调用实例的 `destroy()`。
- [参数、模块示例和存档说明](embed/README.md)

## Windows 桌宠

构建产物在 `release/`。运行 `Jimi.exe` 可直接启动，也可以用 `Jimi-1.0.1-setup.exe` 安装。右键基米打开菜单。右键系统托盘猫头像打开[托盘菜单](docs/Windows托盘.png)，可查看余额、进入小铺、隐藏基米，或切换置顶、鼠标穿透和开机启动。开机启动默认关闭。[基米小铺](docs/Windows小铺.png)为无边框独立窗口，拖动顶部条纹即可移动。

在网页桌面的空白处右键，选“存档 → 导出存档”。再在 Windows 托盘右键基米，选择“导入存档”。双方独立保存，导入时先核对余额。便签不会一并导出。

### 本地构建

在 Windows x64 上安装 Node.js、Rust 的 MSVC 工具链、Visual Studio C++ 桌面开发工具和 Microsoft Edge WebView2。构建网页挂件还需要 Python 3。详见 [Tauri 环境准备](https://v2.tauri.app/start/prerequisites/)。

```powershell
npm ci
npm run dev:win
# 结束开发版后
npm run build:win
npm run build:embed
```

`build:win` 输出 Windows 单文件程序和 NSIS 安装包。`build:embed` 输出独立脚本、演示页、ZIP 和带 TypeScript 声明的模块包。构建产物不提交到 Git。

## 网页桌面

双击 [index.html](index.html) 即可打开桌宠，不需要安装依赖。右键基米或点击任务栏猫头打开菜单，手机上也可以长按基米。双击桌面的“怎么玩.txt”查看玩法。养成数据、便签和设置保存在当前浏览器中。

| 想看什么 | 怎么操作 |
| --- | --- |
| 小跑 | 在离基米较远的空白处右键，选“叫基米过来”。近处会改用走路 |
| 扑跑 | 右键基米 → 动作 → 跑一跑。抢鱼、追蝴蝶和抓老鼠也会用到 |
| 养成和互动 | 摸它、拎起再放下，或在菜单里喂食、摆家具、换表情、陪它玩 |
| 基米小铺 | 点任务栏小店或右键基米。选食物可预览效果，点“喂食”才扣鱼 |
| 赚鱼 | 小铺 → 赚鱼。金框亮起时收网，捞空不扣次数。点任务行可摸头、陪玩或兑换毛团 |
| 专注和声音 | 在“动作”里开启 25 分钟专注或打开猫叫。声音默认关闭 |

第一次打开有 5 条小鱼干。当天第一次摸头加 1 条，陪基米逗蝴蝶满 20 秒加 2 条，这时就能在“东西”里换到毛线球。摸头、捞鱼和逗蝴蝶每天合计最多送 11 条，按本地日期重置。

[挑选食物](docs/基米小铺.png) · [池塘捞鱼](docs/池塘捞鱼.png) · [完整奖励和食物表](docs/基米桌宠设计.md#养成)

本地表情册需要通过 HTTP 读取 `faces.json`。在项目根目录运行 `python -m http.server 8000 --bind 127.0.0.1`，然后打开 [桌宠](http://127.0.0.1:8000/) 或 [表情册](http://127.0.0.1:8000/faces/)。

## 项目结构

| 位置 | 用途 |
| --- | --- |
| `index.html` | 网页入口和桌面样式。`pet/index.html` 用于兼容旧网址 |
| `pet/pet.js` | 动作、逐帧位移、拖放、追逐与渲染。窗口位置和尺寸由 `host` 提供 |
| `pet/desktop.js`、`pet/art.js`、`pet/save.js` | 共用玩法入口、菜单、图标和存档迁移 |
| `windows/`、`src-tauri/` | Windows 前端、透明工作区、托盘、独立小铺和安装配置 |
| `embed/` | 网页挂件、演示页面、类型声明及使用文档 |
| `pet/shop.js`、`pet/pond.js` | 食物选择、今日奖励和池塘捞鱼。价格和食物效果在 `pet/food.js`，奖励额度在 `pet/care.js` |
| `pet/care.js`、`food.js`、`home.js`、`things.js`、`hunt.js` | 养成、食物、家具、纪念品和抓老鼠 |
| `pet/sound.js`、`pet/sounds/` | 猫叫与呼噜录音 |
| `art/` | 站姿、头部底图、标题和中间图。扑跑、蜷睡、拎起的图由脚本生成 |
| `pet/sprites/`、`pet/sprites.js` | 打包给网页的精灵图及清单，包含 10 个动作和 36 个表情。请通过脚本更新 |
| `faces/`、`docs/` | 独立表情页、透明 PNG、表情总览和设计说明 |
| `tools/`、`tests/` | 素材生成、预览、单文件导出和自动检查 |
| `reference/` | 原图、形象稿、姿势和早期动画试稿。旧脚本仅供参考，当前的生成工具在 `tools/` |
| `gif/`、`基米桌宠.html` | 本地预览和离线副本，由 Git 忽略 |

## 调整跑步

打开 [tools/preview.html](tools/preview.html) 可以并排看两种跑法、慢放和换方向。按键盘左右方向键能逐帧检查落脚位置。预览直接读取网页使用的精灵图。

| 跑法 | 源文件 | 一圈 | 每帧位移 | 注意看 |
| --- | --- | --- | --- | --- |
| 小跑 `run` | [tools/run.py](tools/run.py) | 12 帧 × 34 毫秒 | 5 格 | 对角脚换步，脚掌触地时不滑动 |
| 扑跑 `pounce` | [tools/pounce.py](tools/pounce.py) | 16 帧 × 30 毫秒 | 8 格 | 蹬地、腾空前伸、前爪接住、收腿 |

`jimi.do('run')` 对应菜单的“跑一跑”，触发的是扑跑。小跑可以用 `jimi.do('come', x)` 触发，`x` 是桌面上的目标横坐标。帧位移按显示比例缩放，抓老鼠时只加快播放速度。

开发工具需要 Python 3.10 或更新版本。在项目根目录按需运行以下命令。

```bash
python -m pip install -r tools/requirements.txt
python tools/pack.py --runs
python -m unittest discover -s tests -v
python tools/standalone.py --compare HEAD
```

`--runs` 会重画两种跑法并更新对应的精灵图。测试会从实际打包的图片检查爪子落地、脸部像素、轮廓和生成结果。最后一条命令把当前工作区与指定 Git 版本做成可直接打开的 `gif/跑步对比.html`，也可以将 `HEAD` 换成修改前的提交号。

运行 `npm test` 可检查旧存档、每日奖励、扣款退款和存档迁移。`npm run test:win` 在 Windows 上使用隔离的 WebView2 配置，验证无边框窗口、绘制、托盘菜单、鼠标穿透、小铺交易、重开窗口和存档提示。

浏览器测试会操作实际菜单，检查折返、叫回、喂食、小铺、小屏布局，以及专注期间刷新、取消和领取奖励的行为。测试使用独立存档。首次运行前安装 Playwright 和 Chromium。

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py
npm run test:embed
```

`test:embed` 使用两个不同端口测试跨站接入、长按、商店、重复挂载和清理。也可以将环境变量 `JIMI_SCRIPT_URL` 设为正式脚本地址，再运行 `python tests/widget_smoke.py`。

## 其他素材和离线版

| 目的 | 在根目录运行 |
| --- | --- |
| 更新表情册、总览和标题 | `python tools/faces.py`。字体优先使用 Noto Sans CJK 粗体，也支持微软雅黑或苹方。字体不同会改变总览和标题 |
| 重新生成蜷睡或被拎起的中间图 | `python tools/sleep.py` 或 `python tools/held.py` |
| 只生成扑跑中间图 | `python tools/pounce.py` |
| 重新打包全部动作和表情 | `python tools/pack.py`。修改了中间图或表情后运行 |
| 导出单个动作的 GIF 草稿 | `python tools/anim.py walk` 或 `python tools/run.py` |
| 导出可单独复制的桌宠 | `python tools/standalone.py`。把当前网页、精灵图和声音嵌入根目录的 `基米桌宠.html` |

改动 JavaScript、样式或精灵图后，需要重新导出单文件才能在离线副本中看到更新。推送到 `main` 后，[GitHub Actions](.github/workflows/pages.yml) 会构建网页挂件并部署 `embed/`、首页、`pet/`、`faces/` 和 `art/title.png`。部署不包含 Windows 程序。

## 只使用动画引擎

把 `pet/` 里的 `sprites.js`、`pet.js` 和 `sprites/` 拷到目标网页的 `pet/` 目录，按以下顺序加载。

```html
<script src="pet/sprites.js"></script>
<script src="pet/pet.js"></script>
<script>createJimi({ base: 'pet/' })</script>
```

大小用 `size` 调，比如 `createJimi({ base: 'pet/', size: .8 })`。1 是图的原始大小，默认 0.6。

想要右键菜单，就传一个 `onMenu` 函数，右键或长按时会调用它。菜单的写法可以参考 `pet/desktop.js`。

## 表情列表

![基米的全部表情](docs/faces.png)

36 个表情均为 132×128 的透明 PNG。放大显示时请用最近邻缩放（CSS `image-rendering: pixelated`）。要增加表情，在 `tools/faces.py` 的表情表中添加绘制函数，再更新表情册并完整打包。

| 分类 | 表情和文件名 |
| --- | --- |
| 日常 | 平静 `normal`、好奇 `big`、不爽 `sulk`、无语 `speechless`、斜眼看你 `sideeye`、好困 `drowsy` |
| 开心 | 舒服 `happy`、大笑 `laugh`、惊喜 `excited`、星星眼 `star`、爱心眼 `heart`、眨眼 `wink`、得意 `smug`、害羞 `shy` |
| 难过 | 委屈 `pity`、泪汪汪 `teary`、大哭 `cry`、尴尬 `awkward` |
| 炸毛 | 生气 `angry`、哈气 `hiss`、吓到 `shock`、晕了 `dizzy`、疑惑 `confused` |
| 吃喝玩睡 | 喵 `meow`、馋了 `lick`、略略略 `bleh`、叼小鱼干 `fish`、嚼嚼嚼 `chew`、打哈欠 `yawn`、睡着 `sleep`、睡出泡泡 `bubble`、装酷 `shades` |
| 看方向 | 看左边 `left`、看右边 `right`、看上面 `up`、看下面 `down` |

## 素材说明

猫叫和呼噜都是真猫的录音，来自维基共享资源：

- `pet/sounds/meow1.mp3`：[Meow.ogg](https://commons.wikimedia.org/wiki/File:Meow.ogg)，作者 Dcrosby（英文维基百科），[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)，剪短、降噪、调了音量
- `pet/sounds/meow2.mp3` 到 `meow6.mp3`：[Felis silvestris catus meows.ogg](https://commons.wikimedia.org/wiki/File:Felis_silvestris_catus_meows.ogg)，作者 Tobias Puderer，[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)，剪成五声、调了音量
- `pet/sounds/purr.mp3`：[Purring cat.oga](https://commons.wikimedia.org/wiki/File:Purring_cat.oga)，作者 Mysid，公有领域

`meow1.mp3` 到 `meow6.mp3` 同样按 CC BY-SA 3.0 提供。

站姿和头部底图由一张像素画参考图还原而来。
