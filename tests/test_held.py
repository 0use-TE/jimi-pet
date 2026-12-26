"""拎起动画的轮廓、帧时间、脚底位置和生成结果。"""
import json
from pathlib import Path
import sys
import unittest

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import held
import pack


class Held(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        meta = json.loads(pack.MANIFEST.read_text(encoding='utf-8')
                          .removeprefix(pack.PREFIX).rstrip().removesuffix(';'))
        a = cls.sheet = meta['anims']['held']
        with Image.open(ROOT / 'pet' / a['src']) as im:
            image = np.array(im.convert('RGBA'))
        w, h, cols = a['w'], a['h'], meta['cols']
        cls.frames = []
        for i in range(a['n']):
            x, y = i % cols * w, i // cols * h
            cls.frames.append(image[y:y+h, x:x+w])

    def test_pack_matches_source(self):
        frames, at, actions = held.frames()
        self.assertEqual(at, (self.sheet['x'], self.sheet['y']))
        self.assertEqual(actions, self.sheet['actions'])
        for raw, actual in zip(frames, self.frames, strict=True):
            raw[raw[..., 3] == 0] = 0
            np.testing.assert_array_equal(raw, actual)

    def test_flank_at_rest(self):
        # 前爪自然下垂时，肩下到肘部是连续的外沿。旧版在第 177 行向外凸出约 10 格。
        a = self.sheet
        for i in (m['first'] for m in a['actions'] if m['key'] != 'classic'):
            with self.subTest(frame=i):
                mask = self.frames[i][161-a['y']:185-a['y'], 100-a['x']:155-a['x'], 3] > 0
                self.assertTrue(mask.any(axis=1).all())
                edge = mask.argmax(axis=1)
                self.assertLessEqual(np.ptp(edge), 6)

    def test_motion_and_bounds(self):
        a = self.sheet
        self.assertEqual([move['key'] for move in a['actions']], ['classic', 'paddle', 'cuddle'])
        expected = len(a['extra'])
        for move in a['actions']:
            self.assertEqual(move['first'], expected)
            self.assertTrue(all(t > 0 for t in move['times']))
            frames = self.frames[expected:expected + len(move['times'])]
            # 循环里头部、两只前爪和后脚都应有动作，不能只换表情。
            for top, bottom in [(40, 120), (160, 210), (235, 274)]:
                poses = {g[top-a['y']:bottom-a['y']].tobytes() for g in frames}
                self.assertGreaterEqual(len(poses), 4)
            expected += len(move['times'])
        self.assertEqual(expected, a['n'])
        extra = []
        for i, g in enumerate(self.frames):
            with self.subTest(frame=i):
                mask = g[..., 3] > 0
                self.assertFalse(mask[[0, -1]].any() or mask[:, [0, -1]].any())
                self.assertEqual(ndimage.label(mask, np.ones((3, 3)))[1], 1)
                extra.append(np.nonzero(mask)[0].max() + a['y'] + 1 - 224)
        n = len(a['extra'])
        self.assertEqual(extra[:n], a['extra'])
        self.assertEqual(max(extra[n:]), a['hang'])
        self.assertTrue(np.all(np.diff(extra[:n//2]) > 0))
        self.assertTrue(np.all(np.diff(extra[n//2:n]) < 0))


if __name__ == '__main__':
    unittest.main()
