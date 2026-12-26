"""导出离线桌宠，或用 --compare HEAD 导出两套跑法的前后对照。只用 Python 标准库。"""
import argparse
import base64
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def read(path, revision=None):
    if revision:
        return subprocess.check_output(['git', 'show', f'{revision}:{path}'], cwd=ROOT)
    return (ROOT / path).read_bytes()


def url(path, revision=None):
    mime = 'audio/mpeg' if path.endswith('.mp3') else 'image/png'
    return f'data:{mime};base64,' + base64.b64encode(read(path, revision)).decode('ascii')


def desktop():
    def inline(match):
        js = read('pet/' + match[1]).decode('utf-8')
        js = re.sub(r'sprites/[\w-]+\.png|sounds/[\w-]+\.mp3', lambda m: url('pet/' + m[0]), js)
        return '<script>' + js + '</script>'

    html = read('index.html').decode('utf-8')
    html = re.sub(r'^<(?:base |link rel="icon").*\n', '', html, flags=re.MULTILINE)
    return re.sub(r'<script src="([\w-]+\.js)"></script>', inline, html)


def running(revision=None):
    js = read('pet/sprites.js', revision).decode('utf-8')
    data = json.loads(js.split('window.JIMI_SPRITES = ', 1)[1].strip().removesuffix(';'))
    keys = ('run', 'pounce')
    data['anims'] = {k: data['anims'][k] for k in keys}
    for asset in data['anims'].values():
        asset['src'] = url('pet/' + asset['src'], revision)
    return {k: data[k] for k in ('w', 'cols', 'anims')}


def comparison(revision):
    html = read('tools/preview.html').decode('utf-8')
    pair = json.dumps([running(revision), running()], separators=(',', ':'))
    return html.replace('<script src="../pet/sprites.js"></script>',
                        f'<script>window.JIMI_COMPARE = {pair}</script>')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compare', metavar='REV', help='用 Git 版本和工作区的跑步动画做对比')
    revision = parser.parse_args().compare
    if revision:
        target = ROOT / 'gif/跑步对比.html'
        html = comparison(revision)
    else:
        target = ROOT / '基米桌宠.html'
        html = desktop()
    target.parent.mkdir(exist_ok=True)
    target.write_text(html, encoding='utf-8', newline='\n')
    print(target)
