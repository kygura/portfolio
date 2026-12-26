# Prints the site's scene posters as black ink on a transparent sheet. Run from the repo root; needs numpy and Pillow. Writes to ink-design/img.
import numpy as np, sys
from PIL import Image, ImageFilter, ImageOps
def blur(a,r): return np.asarray(Image.fromarray(np.clip(a*255,0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)),float)/255
def ink(src,out,W=1920,lo=.30,hi=.72,cell=9,r=2.2,gamma=1.0,crop=None,inv=False,edge=.9,med=5,ang=45,eq=True):
    im=Image.open(src).convert('RGB')
    if crop: im=im.crop(crop)
    im=im.filter(ImageFilter.MedianFilter(med)).filter(ImageFilter.GaussianBlur(r))
    H=round(im.height*W/im.width); im=im.resize((W,H),Image.LANCZOS)
    g=ImageOps.grayscale(im)
    if eq: g=ImageOps.autocontrast(g,cutoff=1)
    a=np.asarray(g,float)/255
    if inv: a=1-a
    a=a**gamma
    # local contrast
    a=np.clip(a+(a-blur(a,40))*.55,0,1)
    # edge ink
    d=blur(a,2.2)-1.02*blur(a,5); e=d<-.045*edge if edge else np.zeros_like(a,bool)
    y,x=np.mgrid[0:H,0:W]; t=np.deg2rad(ang)
    u=(x*np.cos(t)+y*np.sin(t))*np.pi/cell; v=(-x*np.sin(t)+y*np.cos(t))*np.pi/cell
    s=(np.cos(u)*np.cos(v)+1)/2          # 0..1
    n=np.clip((a-lo)/(hi-lo),0,1)
    k=(s>n*.86+.1)                         # dots shrink as it gets lighter
    m=(a<lo)|((a<hi)&k)|e
    # soften by supersampling
    al=Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.GaussianBlur(.6))
    o=Image.new('LA',(W,H),0); o.putalpha(al)
    o.convert('RGBA').save(out,lossless=False,quality=60,alpha_quality=70,method=6) if out.endswith('webp') else o.save(out,optimize=True)
    return o
if __name__=='__main__':
    S='public/posters/scenes/'
    P={'orb':dict(lo=.33,hi=.62),'sea':dict(lo=.34,hi=.6),'drift':dict(lo=.36,hi=.7),'rift':dict(lo=.38,hi=.7),'room':dict(lo=.33,hi=.62),'cliff':dict(lo=.36,hi=.66),'beach':dict(lo=.36,hi=.66),'field':dict(lo=.45,hi=.5,inv=True,edge=0,med=3,r=1),'ruins':dict(lo=.38,hi=.68),'astral':dict(lo=.36,hi=.62)}
    import os; os.makedirs('ink-design/img',exist_ok=True)
    for k,p in P.items(): ink(S+k+'.webp',f'ink-design/img/{k}.webp',**p)
