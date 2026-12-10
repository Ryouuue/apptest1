# Writes Tempo's launcher icons (plain, round and adaptive foreground) and splash screens into the Android project,
# from build/icon.png (the Ember flame). Needs Pillow:  python make-icons.py
import os, glob
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, 'android', 'app', 'src', 'main', 'res')
BG = (22, 24, 28, 255)  # the desktop title bar's charcoal
logo = Image.open(os.path.join(HERE, '..', 'build', 'icon.png')).convert('RGBA')
logo = logo.crop(logo.getbbox())

def place(size, frac, bg=None, round_=False):
    im = Image.new('RGBA', (size, size), bg or (0, 0, 0, 0))
    l = logo.copy(); l.thumbnail((int(size * frac), int(size * frac)), Image.LANCZOS)
    im.alpha_composite(l, ((size - l.width) // 2, (size - l.height) // 2))
    if round_:
        m = Image.new('L', (size, size), 0); ImageDraw.Draw(m).ellipse((0, 0, size - 1, size - 1), fill=255)
        im.putalpha(Image.composite(im.getchannel('A'), m, m))
    return im

for d, s in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    out = os.path.join(RES, 'mipmap-' + d)
    place(s, .66, BG).save(os.path.join(out, 'ic_launcher.png'))
    place(s, .66, BG, True).save(os.path.join(out, 'ic_launcher_round.png'))
    place(int(s * 108 / 48), .42).save(os.path.join(out, 'ic_launcher_foreground.png'))  # adaptive: 108dp canvas, logo in the safe middle
with open(os.path.join(RES, 'values', 'ic_launcher_background.xml'), 'w') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#16181C</color>\n</resources>\n')
for f in glob.glob(os.path.join(RES, 'drawable*', 'splash.png')):
    w, h = Image.open(f).size
    im = Image.new('RGBA', (w, h), (5, 6, 10, 255)); l = logo.copy(); l.thumbnail((min(w, h) // 3,) * 2, Image.LANCZOS)
    im.alpha_composite(l, ((w - l.width) // 2, (h - l.height) // 2)); im.convert('RGB').save(f)
print('icons and splash written to', RES)
