"""从生成脚本一直检查到网页实际使用的精灵图。运行 python -m unittest discover -s tests。"""
import json
import math
from pathlib import Path
import sys
import unittest

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import pack
import pounce
import run

FOOT = 224  # pet/pet.js 贴任务栏的基准线
GAITS = {'run': run, 'pounce': pounce}


def pixels(path):
    with Image.open(ROOT / path) as im:
        return np.array(im.convert('RGBA'))


class Gaits(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(pack.MANIFEST.read_text(encoding='utf-8')
                              .removeprefix(pack.PREFIX).rstrip().removesuffix(';'))
        cls.frames = {}
        for key in GAITS:
            a = cls.data['anims'][key]
            image = pixels(Path('pet') / a['src'])
            w, h, cols = a['w'], a['h'], cls.data['cols']
            cls.frames[key] = []
            for i in range(a['n']):
                x, y = i % cols * w, i // cols * h
                cls.frames[key].append(image[y:y+h, x:x+w])

    def test_pack_matches_source(self):
        for key, gait in GAITS.items():
            with self.subTest(action=key):
                a = self.data['anims'][key]
                self.assertEqual((a['n'], a['ms'], a['step']), (gait.N, gait.MS, gait.STEP))
                frames, at = gait.frames()
                self.assertEqual(at, (a['x'], a['y']))
                for raw, actual in zip(frames, self.frames[key], strict=True):
                    raw[raw[..., 3] == 0] = 0
                    np.testing.assert_array_equal(raw, actual)
        np.testing.assert_array_equal(np.concatenate(self.frames['pounce'], 1), pixels('art/pounce.png'))

    def test_silhouette_and_face(self):
        # 根据两套步态的抬头量找眼睛和嘴，直接与站姿原画逐像素比较。
        face = pixels('art/stand.png')[58:108, 125:197]
        for key, frames in self.frames.items():
            a = self.data['anims'][key]
            if key == 'run':
                offsets = [(0, run.LOW - round(2.5*math.cos(i*math.tau*2/run.N - .25)))
                           for i in range(run.N)]
            else:
                offsets = [(x, y + run.LEG) for _, _, _, x, y in pounce.POSES]
            for i, (g, shift) in enumerate(zip(frames, offsets, strict=True)):
                with self.subTest(action=key, frame=i):
                    mask = g[..., 3] > 0
                    self.assertFalse(mask[[0, -1]].any() or mask[:, [0, -1]].any())
                    self.assertEqual(ndimage.label(mask, np.ones((3, 3)))[1], 1)
                    x = 12 + shift[0] - a['x'] + 125
                    y = 26 + shift[1] - a['y'] + 58
                    np.testing.assert_array_equal(g[y:y+50, x:x+72], face)
                    self.assertLessEqual(max(abs(v - u) for u, v in zip(offsets[i-1], shift)), 5)

    def test_planted_paws(self):
        # 底行里同一只爪子的趾缝很窄。把每只爪子换算到桌面坐标，再比较前后帧。
        for key, gait in GAITS.items():
            a = self.data['anims'][key]
            previous, flight = {}, []
            for i, g in enumerate(self.frames[key]):
                with self.subTest(action=key, frame=i):
                    ground = FOOT - a['y']
                    self.assertFalse(g[ground+1:, :, 3].any())
                    row = np.flatnonzero(g[ground, :, 3]) + a['x'] + i * a['step']
                    paws = np.split(row, np.flatnonzero(np.diff(row) > 6) + 1) if row.size else []
                    feet = {name: gait.footfall(name, i) for name in gait.LEGS}
                    down = sorted((x, name) for name, (x, lift, _) in feet.items() if not lift)
                    self.assertEqual(len(paws), len(down))
                    current = {name: paw for (_, name), paw in zip(down, paws)}
                    for name in previous.keys() & current.keys():
                        np.testing.assert_array_equal(previous[name], current[name])
                    if key == 'run':
                        self.assertIn(set(current), ({'HL', 'FR'}, {'HR', 'FL'}))
                    elif not current:
                        flight.append(i)
                    previous = current
            if key == 'pounce':
                self.assertEqual(flight, [6, 7, 14, 15])
