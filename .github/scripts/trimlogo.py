# Rogne les marges transparentes des logos récupérés sur Dex
import json
from PIL import Image
b = json.load(open('data/dex-bilan.json'))
for x in b['ok']:
    f = 'data/logo/%s.png' % x.split('←')[0]
    im = Image.open(f).convert('RGBA')
    bb = im.getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox()
    if bb: im = im.crop(bb)
    im.save(f, optimize=True)
    print(f, im.size)
