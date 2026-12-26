#!/usr/bin/env python3
"""把 gif/1x 里的动画打包成一个可以直接打开的预览页：预览.html"""
import base64, json
from pathlib import Path
H = Path(__file__).resolve().parent
L = json.loads((H / 'list.json').read_text())
def uri(p): return f'data:image/{p.suffix[1:]};base64,' + base64.b64encode(p.read_bytes()).decode()
def size(p): b = p.read_bytes(); return b[6] | b[7] << 8, b[8] | b[9] << 8
def card(a):
    p = H / f"gif/1x/{a['key']}.gif"; w, h = size(p)
    return f'<figure><img src="{uri(p)}" width="{w}" height="{h}" alt="基米：{a["name"]}"><figcaption>{a["name"]}</figcaption></figure>'
walk = H / 'gif/1x/walk.gif'; ww, wh = size(walk)
html = f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>基米的动画（预览）</title>
<style>
:root {{ color-scheme: light; --sky: #8db3c7; --cream: #f4e3cd; --ink: #17121a; }}
* {{ box-sizing: border-box; min-width: 0; }}
body {{ margin: 0; background: var(--sky); color: var(--ink); font: 16px/1.5 "PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", sans-serif; }}
img {{ display: block; height: auto; image-rendering: pixelated; }}
header {{ padding: 24px clamp(16px, 4vw, 48px) 0; }}
h1 {{ margin: 0; }}
h2 {{ margin: 0 0 12px; font-size: 20px; }}
section {{ padding: 28px clamp(16px, 4vw, 48px) 12px; }}
#road {{ --z: 2; container-type: inline-size; position: relative; height: calc({wh - 3}px * var(--z)); overflow: hidden; border-bottom: 3px solid var(--ink); background: linear-gradient(var(--sky) calc(100% - 15px * var(--z)), var(--cream) 0); }}
#road div {{ width: calc({ww}px * var(--z)); animation: go 44s linear infinite; }}
#road img {{ width: 100%; animation: turn 44s step-end infinite; }}
@keyframes go {{ 50% {{ transform: translateX(calc(100cqw - {ww}px * var(--z))); }} }}
@keyframes turn {{ 50% {{ transform: scaleX(-1); }} }}
.grid {{ display: grid; gap: 20px 16px; grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--w)), 1fr)); }}
.head {{ --w: 344px; }} .body {{ --w: 484px; }}
figure {{ margin: 0; display: grid; justify-items: center; align-content: end; gap: 4px; }}
.head img {{ width: 344px; max-width: 100%; }} .body img {{ width: 484px; max-width: 100%; }}
figcaption {{ font-weight: 700; }}
@media (max-width: 799px) {{ #road {{ --z: 1; }} .head {{ --w: 172px; }} .body {{ --w: 242px; }} .head img {{ width: 172px; }} .body img {{ width: 242px; }} .grid {{ gap: 14px 0; }} }}
</style>
</head>
<body>
<header><h1><img src="{uri(H.parent / 'jimi-pet/art/title.png')}" alt="基米" width="140"></h1></header>
<section aria-label="散步"><h2>散步</h2><div id="road"><div><img src="{uri(walk)}" alt="基米来回散步"></div></div></section>
<section><h2>全身</h2><div class="grid body">{''.join(card(a) for a in L if a['kind'] == 'body' and a['key'] != 'walk')}</div></section>
<section><h2>表情</h2><div class="grid head">{''.join(card(a) for a in L if a['kind'] == 'head')}</div></section>
<script>
{{ // 走多快由步幅决定：一圈步子 960 毫秒走 20 格
  const road = document.getElementById('road'), set = () => {{
    const w = road.firstElementChild.clientWidth, s = Math.max(4, 2 * (road.clientWidth - w) / (20 * w / {ww} / .96));
    for (const e of road.querySelectorAll('div, img')) e.style.animationDuration = s + 's';
  }};
  set(); addEventListener('resize', set);
}}
</script>
</body>
</html>
'''
(H / '预览.html').write_text(html); print('预览.html', len(html) // 1024, 'KB')
