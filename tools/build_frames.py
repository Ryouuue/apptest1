# Builds assets/frames/ (avatar frames for the shop) from the raw "assets/Profile avatar" folder: white or black
# backgrounds are flood-filled away from the corners and the middle, everything is shrunk to 360 px WebP, and the
# hole each frame leaves for the avatar is measured (printed as the [scale, centre x, centre y] table shop.js uses).
#   python tools/build_frames.py
import os, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = os.path.join(ROOT, 'assets', 'Profile avatar')
OUT = os.path.join(ROOT, 'assets', 'frames')
PX = 360
# id: (file, background to remove: '' | 'white' | 'black' | 'glow', hole override [cx, cy, d] as fractions for hair overlays)
FRAMES = {
    'fr-chubby': ('Chubby Yellow Avatar Frame Mascot.png', '', None),
    'fr-cyber': ('Cyberpunk Hair and Collar Overlay.png', '', (.5, .5, .5)),
    'fr-adventure': ('Finn Hat Adventure Avatar Frame.png', '', None),
    'fr-sketch': ('Graphite Sketch Hair Silhouette.png', '', (.5, .56, .52)),
    'fr-golden': ('Jake-Inspired Golden Dog Avatar Frame.png', 'black', None),
    'fr-neonbob': ('Lucy-Inspired Neon Hair Avatar Frame.png', '', (.5, .5, .5)),
    'fr-twintail': ('Neon Cyberpunk Twin-Tail Avatar Frame.png', '', (.5, .5, .5)),
    'fr-hachiware': ('download (10).jpg', 'white', None),
    'fr-rakko': ('download (11).jpg', 'white', None),
    'fr-starpath': ('download (12).jpg', 'glow', None),
    'fr-rainbow': ('download (6).jpg', 'white', None),
    'fr-momonga': ('download (7).jpg', 'white', None),
    'fr-usagi': ('download (8).jpg', 'white', None),
    'fr-chiikawa': ('download (9).jpg', 'white', None),
    'fr-berry': ('strawberry \U0001F353.jpg', 'white', None),
}

def key(rgb, kind):
    a = rgb.astype(np.float32) / 255
    H, W, _ = a.shape
    mx, mn = a.max(-1), a.min(-1)
    bg = (mn > .9) & (mx - mn < .08) if kind == 'white' else (mx < .12)
    lab, _ = nd.label(bg)
    seeds = [lab[0, 0], lab[0, -1], lab[-1, 0], lab[-1, -1], lab[H // 2, W // 2]]
    m = np.isin(lab, [s for s in seeds if s])
    alpha = 1 - m.astype(np.float32)
    # soften the cut: one pixel of feather, and white fringes fade with how white they are
    edge = nd.binary_dilation(m, iterations=2) & ~m
    if kind == 'white': alpha = np.where(edge, np.clip((1 - mn) / .25, 0, 1), alpha)
    else: alpha = np.where(edge, np.clip(mx / .3, 0, 1), alpha)
    if kind == 'glow':  # the glow over black becomes see-through instead of a dark halo
        dark = (alpha > 0) & (mx < .45)
        alpha = np.where(dark, np.clip(mx / .45, 0, 1), alpha)
        a = np.where(dark[..., None], np.clip(a / np.maximum(alpha[..., None], 1e-3), 0, 1), a)
    return np.dstack([a, alpha])

def hole(alpha):
    H, W = alpha.shape
    clear = alpha < .5
    lab, _ = nd.label(clear)
    c = lab[H // 2, W // 2]
    if not c: return None
    ys, xs = np.where(lab == c)
    if ys.min() == 0 or xs.min() == 0 or ys.max() == H - 1 or xs.max() == W - 1: return None  # open frame
    return ((xs.min() + xs.max()) / 2 / W, (ys.min() + ys.max()) / 2 / H, min(xs.max() - xs.min(), ys.max() - ys.min()) / W)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    table = {}
    for fid, (f, kind, over) in FRAMES.items():
        im = Image.open(os.path.join(SRC, f))
        if kind:
            arr = key(np.array(im.convert('RGB')), kind)
            im = Image.fromarray((arr * 255).round().astype(np.uint8), 'RGBA')
        else:
            im = im.convert('RGBA')
        im = im.resize((PX, PX), Image.LANCZOS)
        im.save(os.path.join(OUT, fid + '.webp'), quality=88, alpha_quality=100, method=6)
        h = over or hole(np.array(im)[..., 3] / 255)
        cx, cy, d = h if h else (.5, .5, .55)
        table[fid] = [round(float(1 / d * (1 if over else .93)), 3), round(float(cx), 3), round(float(cy), 3)]  # .93: the ring overlaps the avatar edge a little instead of leaving a gap
        print(fid, kind or 'png', 'hole' if h and not over else 'manual' if over else 'default', table[fid])
    print(json.dumps(table))
