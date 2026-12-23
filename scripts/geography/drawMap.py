"""地図の材料（terrainHealth.ts の書き出し）と、拡散テストの終わりの位置から PNG を描く。
使い方：python3 drawMap.py <材料のフォルダ> <シード> <出力.png> [diffusion の .jsonl]"""
import gzip, json, sys
import numpy as np
from PIL import Image, ImageDraw

src, seed, out = sys.argv[1:4]
meta = json.load(open(f'{src}/places-{seed}.json'))
R, C, span = meta['rows'], meta['cols'], meta['span']
read = lambda n, t: np.frombuffer(gzip.open(f'{src}/{n}-{seed}.bin.gz').read(), t).reshape(R, C)
z = read('elevation', '<i2').astype('f4')
water = read('water', 'u1')
km = span * 6.1
gy, gx = np.gradient(z, km * 1000 / R, km * 1000 / C)
stops = [(-2600, (5, 10, 50)), (-600, (15, 40, 110)), (-130, (40, 100, 170)), (-40, (90, 170, 210)), (-1, (150, 215, 230)), (0, (90, 140, 80)), (110, (130, 170, 90)), (420, (90, 130, 70)), (1200, (130, 110, 80)), (2200, (160, 150, 140)), (3300, (250, 250, 250))]
img = np.stack([np.interp(z, [a for a, _ in stops], [c[k] for _, c in stops]) for k in range(3)], -1)
img *= np.clip(0.75 - (gx + gy) * 0.6, 0.3, 1)[..., None]
img[water > 0] = (30, 80, 230)
S = 1200
im = Image.fromarray(img.clip(0, 255).astype('uint8')).resize((S, S), Image.LANCZOS)
d = ImageDraw.Draw(im)
k = S / span
h = meta['homeland']
d.rectangle([h['x'] * k, h['y'] * k, (h['x'] + 1) * k, (h['y'] + 1) * k], outline=(255, 60, 40), width=3)
c = meta['crystal']
d.ellipse([c['x'] * k - 5, c['y'] * k - 5, c['x'] * k + 5, c['y'] * k + 5], outline=(255, 0, 255), width=3)
if len(sys.argv) > 4:
    end = [json.loads(l) for l in open(sys.argv[4])][-1]
    col = {'h': (255, 255, 255), 'a': (255, 220, 0), 'u': (255, 120, 0)}
    for s, x, y in end['positions']:
        d.ellipse([x * k - 2, y * k - 2, x * k + 2, y * k + 2], fill=col.get(s, (255, 120, 0)))
d.line([30, S - 30, 30 + 10 / km * S, S - 30], fill=(255, 255, 255), width=4)
d.text((30, S - 50), '10 km', fill=(255, 255, 255))
im.quantize(128).save(out, optimize=True)
