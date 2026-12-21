# pixelfx(MIT, patch-gg) 렌더 시트를 게임용 경량 스트립으로 변환: 최대 12프레임, 공통 bbox 크롭, 피벗 보정
import json, sys, os
from PIL import Image
SRC = sys.argv[1]  # pixelfx checkout
MAP = {'slash':'melee/sword-slash','heavy':'melee/heavy-cleave','fire':'fire/flame-pillar','ice':'ice/ice-shatter','bolt':'lightning/lightning-strike','poison':'nature/poison-cloud','heal':'holy/heal','shield':'holy/divine-shield','summon':'spawn/summon-rise','shadow':'shadow/shadow-flames','rift':'arcane/portal','gravity':'shadow/black-hole','star':'arcane/star-fall','soul':'shadow/soul-drain','rune':'arcane/rune-circle','shock':'impacts/ground-slam','awaken':'holy/sunburst','crit':'impacts/crit-hit'}
OUT = 'public/game-assets/pixelfx'; os.makedirs(OUT, exist_ok=True)
index = {}
for kind, fid in MAP.items():
    name = fid.split('/')[1]; d = f'{SRC}/records/{fid}'
    meta = json.load(open(f'{d}/{name}.json')); px = meta['meta']['pixelfx']; sheet = Image.open(f'{d}/{name}.png').convert('RGBA')
    fw, fh = px['frameSize']; cols = px['columns']; n = px['frames']
    step = max(1, -(-n // 12)); idx = list(range(0, n, step))[:12]
    frames = [sheet.crop(((i % cols) * fw, (i // cols) * fh, (i % cols) * fw + fw, (i // cols) * fh + fh)) for i in idx]
    box = None
    for f in frames:
        b = f.getbbox()
        if b: box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    box = box or (0, 0, fw, fh); w, h = box[2] - box[0], box[3] - box[1]
    strip = Image.new('RGBA', (w * len(frames), h))
    for k, f in enumerate(frames): strip.paste(f.crop(box), (k * w, 0))
    strip.save(f'{OUT}/{kind}.png', optimize=True)
    index[kind] = {'id': fid, 'frameW': w, 'frameH': h, 'frames': len(frames), 'fps': round(px['fps'] / step), 'anchor': [px['pivot'][0] + ((px.get('act') or {}).get('targets') or [0])[0] - box[0], px['pivot'][1] - box[1] - (16 if (px.get('act') or {}).get('targets') else 0)], 'scale': round(min(1, 110 / max(w, h)), 2), 'license': 'MIT (patch-gg/pixelfx)'}
json.dump(index, open(f'{OUT}/index.json', 'w'), indent=1)
print(len(index), 'effects', sum(os.path.getsize(f'{OUT}/{k}.png') for k in index) // 1024, 'KB')
