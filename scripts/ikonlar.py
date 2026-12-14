# Uygulama ikonlarını ve açılış ekranını üretir: python3 scripts/ikonlar.py
import os, glob, io, cairosvg
from PIL import Image
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RENK = '#0b6e66'
ON = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">
<g transform="rotate(-45 54 54)"><rect x="27" y="42" width="54" height="24" rx="12" fill="#fff"/>
<path d="M54 42h15a12 12 0 0 1 0 24H54z" fill="#ffd166"/></g>
<circle cx="74" cy="72" r="11" fill="#fff"/><path d="M74 66v6l4 2" stroke="#0b6e66" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>'''
ic = ON.split('>', 1)[1].replace('</svg>', '')
TAM = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><rect width="108" height="108" fill="{RENK}"/>{ic}</svg>'
YUV = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><circle cx="54" cy="54" r="54" fill="{RENK}"/>{ic}</svg>'
png = lambda svg, w: Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(), output_width=w, output_height=w)))
res = os.path.join(KOK, 'android', 'app', 'src', 'main', 'res')
for yol in glob.glob(res + '/**/*.png', recursive=True):
    ad, boy = os.path.basename(yol), Image.open(yol).size
    if ad == 'ic_launcher_foreground.png': im = png(ON, boy[0])
    elif ad == 'ic_launcher_round.png': im = png(YUV, boy[0])
    elif ad == 'ic_launcher.png':
        k = int(boy[0] * 108 / 72); im = png(TAM, k).crop(((k - boy[0]) // 2,) * 2 + ((k + boy[0]) // 2,) * 2)
    elif ad == 'splash.png':
        im = Image.new('RGB', boy, RENK); s = int(min(boy) * 0.45)
        lg = png(ON.replace('viewBox="0 0 108 108"', 'viewBox="22 22 64 64"'), s); im.paste(lg, ((boy[0] - s) // 2, (boy[1] - s) // 2), lg)
    else: continue
    im.save(yol)
open(os.path.join(res, 'values', 'ic_launcher_background.xml'), 'w').write(f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{RENK.upper()}</color>\n</resources>\n')
png(YUV, 192).save(os.path.join(KOK, 'public', 'favicon.png'))
print('tamam')
