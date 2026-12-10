# Builds assets/capri/ (what the app ships) from the raw "assets/Capri assets" folder.
# Sprite strips become WebP grid sheets plus capri.json (frame size, count, columns, feet anchor); intros and emotes are
# rendered to animated WebP; fonts, voice lines, icons and stickers are copied or shrunk. Needs Pillow + numpy:
#   python tools/build_capri_assets.py
import json, os, shutil, glob, zipfile, io
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = os.path.join(ROOT, 'assets', 'Capri assets')
OUT = os.path.join(ROOT, 'assets', 'capri')
K = .6  # sheets are stored at 60% (230 px tall standing), drawn at ~0.75 of that, so they stay sharp on HiDPI screens

# name: (source strip, frame width, fps, anchor x, anchor y) in source pixels. Anchor = where her feet (or seat) touch.
SHEETS = {
    'idle': ('idle', 116, 20, 61, 364), 'idle_blink': ('idle_blink', 116, 20, 61, 364), 'idle_mouth': ('idle_mouth', 116, 14, 61, 364),
    'walk': ('walk', 240, 14, 142, 364), 'dance': ('dance', 240, 12, 142, 364), 'arrive': ('arrive', 240, 18, 142, 364),
    'leave': ('leave', 240, 18, 142, 364), 'dangle': ('dangle', 240, 16, 142, 300), 'grin': ('grin', 240, 14, 142, 364),
    'glitch': ('glitch', 240, 18, 142, 364), 'sleep': ('sleep', 240, 8, 142, 358), 'wake': ('wake', 240, 15, 142, 364),
    'click': ('click', 144, 30, 72, 72),
    'perch': ('perch', 196, 20, 91, 262), 'perch_blink': ('perch_blink', 196, 20, 91, 262), 'perch_talk': ('perch_talk', 196, 20, 91, 262),
    'perch_music': ('perch_music', 196, 20, 91, 262), 'perch_arrive': ('perch_arrive', 288, 18, 137, 262),
    'perch_leave': ('perch_leave', 288, 18, 137, 262), 'perch_glitch': ('perch_glitch', 288, 18, 137, 262),
    'laydown': ('laydown', 372, 20, 209, 244), 'laydown_blink': ('laydown_blink', 372, 20, 209, 244), 'laydown_talk': ('laydown_talk', 372, 20, 209, 244),
    'laydown_sleep': ('laydown_sleep', 372, 12, 209, 244), 'laydown_glitch': ('laydown_glitch', 440, 18, 243, 244), 'laydown_leave': ('laydown_leave', 440, 18, 243, 244),
}

def sheet(name, src, fw, fps, ax, ay):
    im = Image.open(os.path.join(SRC, 'sprites', src + '.png')).convert('RGBA')
    n, h = im.width // fw, im.height
    w2, h2 = round(fw * K), round(h * K)
    cols = max(1, min(n, 4096 // w2))
    rows = -(-n // cols)
    out = Image.new('RGBA', (cols * w2, rows * h2), (0, 0, 0, 0))
    for i in range(n):
        f = im.crop((i * fw, 0, (i + 1) * fw, h)).resize((w2, h2), Image.LANCZOS)
        out.paste(f, ((i % cols) * w2, (i // cols) * h2))
    out.save(os.path.join(OUT, 'sprites', name + '.webp'), quality=90, alpha_quality=100, method=6)
    return {'w': w2, 'h': h2, 'n': n, 'cols': cols, 'fps': fps, 'ax': round(ax * K, 1), 'ay': round(ay * K, 1)}

def anim(frames, path, dur, size=None, q=78, loop=0):
    fr = [f.convert('RGBA') for f in frames]
    if size: fr = [f.resize(size, Image.LANCZOS) for f in fr]
    fr[0].save(path, save_all=True, append_images=fr[1:], duration=dur, loop=loop, quality=q, method=6)

def emote(folder):
    # frames.txt: "<i> <layer.png> <x> <y> [<closeup.png> <x> <y>]" at the given fps on a size canvas (closeup on its own canvas)
    z = zipfile.ZipFile(os.path.join(SRC, 'emotes', folder + '.zip'))
    meta, rows = {}, []
    for l in z.read('frames.txt').decode().splitlines():
        p = l.split()
        if not p: continue
        if p[0] in ('emote', 'fps', 'size', 'closeup', 'frames'): meta[p[0]] = p[1:]
        else: rows.append(p)
    W, H = map(int, meta['size']); CW, CH = map(int, meta.get('closeup', meta['size']))
    png = lambda n: Image.open(io.BytesIO(z.read(n))).convert('RGBA')
    main, close = [], []
    for p in rows:
        c = Image.new('RGBA', (W, H))
        if p[1] != '-': c.alpha_composite(png(p[1]), (int(p[2]), int(p[3])))
        main.append(c)
        cl = None
        if len(p) > 4:
            cl = Image.new('RGBA', (CW, CH)); cl.alpha_composite(png(p[4]), (int(p[5]), int(p[6])))
        close.append(cl)
    return int(meta['fps'][0]), main, close

def bbox(frames):
    b = None
    for f in frames:
        x = f.getbbox()
        if x: b = x if b is None else (min(b[0], x[0]), min(b[1], x[1]), max(b[2], x[2]), max(b[3], x[3]))
    return b

if __name__ == '__main__':
    for d in ('sprites', 'fx', 'fonts', 'voice', 'desk'):
        os.makedirs(os.path.join(OUT, d), exist_ok=True)
    man = {'scale': K, 'sheets': {n: sheet(n, *v) for n, v in SHEETS.items()}, 'fx': {}}

    # Start-up intros: full-window, part see-through. Peek holds while she looks around; up-close lingers on the big eye.
    for name, durs in (('peek', lambda i: 110 if 2 <= i <= 11 else 60), ('up-close', lambda i: 105 if 13 <= i <= 18 else 70)):
        fr = [Image.open(f).convert('RGBA').resize((960, 540), Image.LANCZOS) for f in sorted(glob.glob(os.path.join(SRC, 'intros', name, '*.png')))]
        d = [durs(i) for i in range(len(fr))]
        fr[0].save(os.path.join(OUT, 'fx', f'intro-{name}.webp'), save_all=True, append_images=fr[1:], duration=d, loop=1, quality=80, method=6)
        man['fx']['intro-' + name] = {'ms': sum(d)}

    # Heart emote: a full-window flourish (lines slash in, a heart blooms and beats, then fades).
    fps, main, _ = emote('heart')
    ms = round(1000 / fps)
    anim(main, os.path.join(OUT, 'fx', 'heart.webp'), ms, (640, 360), 72, 1)
    man['fx']['heart'] = {'ms': len(main) * ms}
    # Chair emote: she zips in on a plastic chair, the close-up of her face, then a long sit that fades out.
    fps, main, close = emote('chair')
    ms = round(1000 / fps)
    b = bbox(main[26:]); seat = (b[0] - 6, b[1] - 6, b[2] + 6, b[3] + 6)  # from frame 26: the zip-in streaks before it span the whole canvas
    anim([f.crop(seat) for f in main[18:54]], os.path.join(OUT, 'fx', 'chair-in.webp'), ms, None, 85, 1)
    anim([f.crop(seat) for f in main[168:266]], os.path.join(OUT, 'fx', 'chair-sit.webp'), ms, None, 85)
    anim([f.crop(seat) for f in main[266:300]], os.path.join(OUT, 'fx', 'chair-out.webp'), ms, None, 85, 1)
    cl = [c for c in close if c is not None]
    anim(cl, os.path.join(OUT, 'fx', 'closeup.webp'), ms, (640, 360), 70, 1)
    man['fx'].update({'chair-in': {'ms': 36 * ms}, 'chair-out': {'ms': 34 * ms}, 'closeup': {'ms': len(cl) * ms},
                      'chair': {'w': seat[2] - seat[0], 'h': seat[3] - seat[1]}})

    # Small pictures: her chip, avatar, face, portrait, cursor, her desk's app icons and the stickers she hands out.
    def small(src, dst, px):
        im = Image.open(os.path.join(SRC, src)).convert('RGBA'); im.thumbnail((px, px), Image.LANCZOS)
        im.save(os.path.join(OUT, dst), quality=90, alpha_quality=100, method=6)
    small('chip.png', 'chip.webp', 118); small('her-computer/capri-avatar.png', 'avatar.webp', 96)
    small('sprites/face.png', 'face.webp', 400); small('capri.png', 'capri.webp', 420); small('cursor.png', 'cursor.webp', 96)
    small('her-computer/capri-perch.png', 'perch.webp', 300)
    for f in glob.glob(os.path.join(SRC, 'her-computer', '*.png')):
        b = os.path.basename(f)[:-4]
        if (b.startswith(('app-', 'sticker-')) and b != 'app-browser') or b == 'boom':  # no browser: she has no internet
            small('her-computer/' + b + '.png', 'desk/' + b + '.webp', 128)
    shutil.copy(os.path.join(SRC, 'her-computer', 'CREDITS.txt'), os.path.join(OUT, 'desk', 'CREDITS.txt'))
    for f in ('CapriMainframe-Bold.ttf', 'ShareTechMono-Regular.ttf', 'BarlowSemiCondensed-Regular.ttf', 'BarlowSemiCondensed-SemiBold.ttf', 'Barlow-OFL.txt', 'OFL-ShareTechMono.txt'):
        shutil.copy(os.path.join(SRC, 'fonts', f), os.path.join(OUT, 'fonts', f))
    for f in glob.glob(os.path.join(SRC, 'voice', '*.wav')):
        shutil.copy(f, os.path.join(OUT, 'voice', os.path.basename(f)))
    json.dump(man, open(os.path.join(OUT, 'capri.json'), 'w'), indent=1)
    print('ok', sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs) // 1024, 'KB')
