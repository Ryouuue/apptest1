# Cuts Jiren out of assets/Companion/dance-jiren.gif for the desk buddy (assets/buddy/jiren): every frame goes through the
# isnet-anime background-removal model (rembg), the magenta aura and flying debris are keyed out where they touch the outside,
# thin poles are opened away, the edges are de-spilled, then the frames are saved as dance.webp (animated) plus two stills.
#   pip install rembg[cpu] pillow numpy scipy; python tools/jiren_cut.py
import numpy as np, os
from PIL import Image, ImageSequence
from scipy import ndimage as nd
from rembg import remove, new_session
ROOT = os.path.join(os.path.dirname(__file__), '..')
src = os.path.join(ROOT, 'assets', 'Companion', 'dance-jiren.gif')
od = os.path.join(ROOT, 'assets', 'buddy', 'jiren'); os.makedirs(od, exist_ok=True)
gif=Image.open(src); frames=[f.convert('RGB') for f in ImageSequence.Iterator(gif)]
ses=new_session('isnet-anime')
def hsv(a):
    r,g,b=a[...,0],a[...,1],a[...,2]; mx=a.max(-1); mn=a.min(-1); d=mx-mn+1e-6
    h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60
    return h,(mx-mn)/(mx+1e-6),mx
outs=[]
for i,f in enumerate(frames):
    o=np.array(remove(f,session=ses)).astype(np.float32)/255
    rgb=np.array(f).astype(np.float32)/255; a=o[...,3]
    h,s,v=hsv(rgb)
    mag=(h>283)&(h<318)&(s>.42)&(v>.45)       # aura magenta, never Jiren's crimson
    yel=(h>18)&(h<75)&(s>.35)                 # flying debris and banners
    out=a<.5
    lab,n=nd.label(mag|yel|out)                     # aura/debris only where it touches the outside: specks inside him stay
    ids=np.unique(lab[out]); a=np.where(np.isin(lab,ids[ids>0])&(mag|yel),0,a)
    m=nd.binary_opening(a>.5,iterations=2)          # drops thin banner poles
    lab,n=nd.label(m)
    if n: keep=lab==(1+np.argmax(nd.sum(m,lab,range(1,n+1)))); a=a*nd.binary_dilation(keep,iterations=2)
    # soft fade where the GIF crops him (hands at the sides, legs at the bottom)
    H,W=a.shape; yy,xx=np.mgrid[0:H,0:W]
    fade=np.clip(np.minimum.reduce([xx/10,(W-1-xx)/10,(H-1-yy)/26]),0,1); a=a*fade
    # despill: partly see-through edge pixels drift from magenta toward Jiren's crimson
    edge=(a<.95)&(a>0); rgb2=rgb.copy()
    rgb2[...,1]=np.where(edge,np.minimum(rgb[...,1],rgb[...,0]*.72),rgb[...,1]); rgb2[...,2]=np.where(edge,np.minimum(rgb[...,2],rgb[...,0]*.8),rgb[...,2])
    outs.append(np.dstack([rgb2,a]))
A=np.stack([o[...,3] for o in outs]).max(0)>.03
ys,xs=np.where(A); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
print('box',x0,y0,x1,y1,'size',x1-x0,y1-y0)
# 75% size (201 x 240), the whole dance as one animated WebP at the GIF's 40 ms, plus the two stills the buddy needs.
fr = [Image.fromarray((o[y0:y1, x0:x1] * 255).round().astype(np.uint8), 'RGBA') for o in outs]
fr = [f.resize((round(f.width * .75), round(f.height * .75)), Image.LANCZOS) for f in fr]
fr[0].save(os.path.join(od, 'dance.webp'), save_all=True, append_images=fr[1:], duration=40, loop=0, quality=82, method=6, alpha_quality=90)
fr[40].save(os.path.join(od, 'stand.webp'), quality=88, method=6)  # closed mouth: walking
fr[60].save(os.path.join(od, 'yell.webp'), quality=88, method=6)   # open mouth: held, thrown, knocked down
