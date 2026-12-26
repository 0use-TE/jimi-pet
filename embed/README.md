# 基米网页挂件

复制到网页的 `</body>` 前即可。脚本自带动作、商店、游戏、图片和猫叫，初次打开静音。

```html
<script defer src="https://0use.net/jimi-pet/embed/jimi.js"></script>
```

[在线试用](https://0use.net/jimi-pet/embed/) · [下载 ZIP](https://0use.net/jimi-pet/embed/jimi-web-1.0.0.zip) · [下载模块包](https://0use.net/jimi-pet/embed/jimi-pet-web-1.0.0.tgz)

自行托管时把 `jimi.js` 放到网站的 `/assets/`，再按需调整大小和底部留白。

```html
<script defer src="/assets/jimi.js" data-size="0.6" data-bottom="12"></script>
```

## 选项

| 属性 | 默认 | 用途 |
| --- | --- | --- |
| data-size | 0.6 | 大小，0.25～1.5 |
| data-bottom | 0 | 离底部的像素数，可避开固定导航 |
| data-position | 0.78 | 初次出现的位置，0 最左，1 最右 |
| data-z-index | 9999 | 调整与页面弹窗的层级 |
| data-storage | true | 设为 false 时仅在本次挂载期间保存进度 |
| data-storage-key | default | 同一网站多只基米请用不同存档名 |
| data-sound | 上次设置 | true 或 false，首次使用默认关闭。浏览器可能要求互动后才能播放声音 |
| data-auto | true | false 时自行调用 `JimiPet.mount({size: .6})` |

右键或手机长按基米，可以投喂、玩游戏、买家具。点“收起基米”后，点右下角的小猫头即可恢复。基米出门后点小背包可以查看倒计时或叫它回来。调用 `hide()` 会完全隐藏，再用 `show()` 显示。网页版只在当前站点保存进度，挂件不会把数据上传给作者。脚本自带资源，严苛的 CSP 需允许本脚本、内联样式和 data: 图片及音频。支持为 script 设置 nonce 并传给挂件样式。

## 模块接入

可直接通过网址安装，也可下载后用 `npm install ./jimi-pet-web-1.0.0.tgz` 安装。

```bash
npm install https://0use.net/jimi-pet/embed/jimi-pet-web-1.0.0.tgz
```

在组件挂载后运行，在卸载时调用 destroy。直接使用浏览器模块时，把下面的包名换成 `https://0use.net/jimi-pet/embed/jimi.esm.js`，并在 `<script type="module">` 内运行。

```js
import { mount } from 'jimi-pet-web';
const jimi = mount({ bottom: 48, size: .55 });
jimi.say('喵！');
jimi.act('run');
jimi.openShop('earn');
// 组件卸载时
jimi.destroy();
```

模块实例支持 `show()`、`hide()`、`say(text, ms)`、`act(name)`、`feed()`、`openShop('food' | 'earn')`、`destroy()`。经典脚本提供 `JimiPet.instance` 和 `JimiPet.destroy()`，同一页重复加载只会自动创建一次。

## 自行托管

静态服务器上以 `text/javascript` 提供脚本。跨域导入模块时，资源服务器需允许 CORS。线上脚本会随版本更新。希望锁定当前版本可下载 ZIP，用包内的 `integrity.txt` 核对 SHA-384。分发时请附带 CREDITS.txt 中的音频署名和许可。
