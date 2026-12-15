import base64,re
from PIL import Image
U="/sessions/sweet-hopeful-shannon/mnt/uploads/Screenshot 2026-12-05 "
def b64(p): return base64.b64encode(open(p,'rb').read()).decode()
def shot(n,w=1500):
    im=Image.open(U+n+".png").convert("RGB"); im=im.resize((w,int(im.height*w/im.width)),Image.LANCZOS); im.save(f"/tmp/sl/s{n}.jpg",quality=84); return b64(f"/tmp/sl/s{n}.jpg")
dash=shot("184523"); clo=shot("184651"); mp=shot("184800")
bird=Image.open("/sessions/sweet-hopeful-shannon/mnt/mfu/align/align-app/public/nmc-logo-bird.png").convert("RGBA")
bird.thumbnail((700,1000)); bird.save("/tmp/sl/bird.png",optimize=True); birdb=b64("/tmp/sl/bird.png")
logo=Image.open("/sessions/sweet-hopeful-shannon/mnt/mfu/align/align-app/public/nmc-logo.jpg").convert("RGB").resize((220,220)); logo.save("/tmp/sl/logo.jpg",quality=88); logob=b64("/tmp/sl/logo.jpg")
qr=open("/tmp/sl/qr.svg").read()
qr=qr.replace('<svg ','<svg viewBox="0 0 31 31" ',1)
qr=re.sub(r'width="31" height="31"','width="100%" height="100%"',qr,1)
clip=b64("/sessions/sweet-hopeful-shannon/mnt/mfu/align/docs/demo-day/RAISE2-XX-NAN-ALIGN-real.mp4")
F={w:b64(f"/tmp/sl/plex-{w}.woff2") for w in ("Regular","SemiBold","Bold")}
html=open("/tmp/sl/template-th.html",encoding="utf-8").read()
for k,v in {"@@DASH@@":dash,"@@CLO@@":clo,"@@MAP@@":mp,"@@BIRD@@":birdb,"@@LOGO@@":logob,"@@CLIP@@":clip,"@@QR@@":qr,"@@F400@@":F["Regular"],"@@F600@@":F["SemiBold"],"@@F700@@":F["Bold"]}.items():
    html=html.replace(k,v)
out="/sessions/sweet-hopeful-shannon/mnt/mfu/align/docs/demo-day/raise2-slides-v2-th.html"
open(out,"w",encoding="utf-8").write(html); print(len(html)//1024,"KB")
