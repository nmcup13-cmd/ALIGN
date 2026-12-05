src=open('/tmp/clip/make.py',encoding='utf-8').read().split("SC=[")[0]
exec(src)
U="/sessions/sweet-hopeful-shannon/mnt/uploads/Screenshot 2026-12-05 "
def L(n): return Image.open(U+n+".png").convert("RGB")
IM={"hero":L("185125"),"dash":L("184523"),"clo":L("184651"),"syl":L("184721"),"map":L("184800"),"word":L("184920")}
WX,WY,WW,WH=100,70,1720,860   # window for screenshot
def shot(cv,name,t,dur,f0,f1,z0=1.0,z1=1.22,crop=None):
    """f0,f1 = focus (fx,fy) in 0..1 of source; crop=(x0,y0,x1,y1) fractions to restrict source region"""
    im=IM[name]
    if crop:
        w,h=im.size; im=im.crop((int(crop[0]*w),int(crop[1]*h),int(crop[2]*w),int(crop[3]*h)))
    p=ease(t/dur); z=z0+(z1-z0)*p
    fx=f0[0]+(f1[0]-f0[0])*p; fy=f0[1]+(f1[1]-f0[1])*p
    sw,sh=im.size; asp=WW/WH
    cw=sw/z; ch=cw/asp
    if ch>sh/z*1.0001 and ch>sh: ch=sh; cw=ch*asp
    cx=min(max(fx*sw,cw/2),sw-cw/2); cy=min(max(fy*sh,ch/2),sh-ch/2)
    c=im.crop((int(cx-cw/2),int(cy-ch/2),int(cx+cw/2),int(cy+ch/2))).resize((WW,WH),Image.LANCZOS)
    cv.box(WX-8,WY-8,WW+16,WH+16,fill=C["surf"],outline=C["line"],r=22)
    cv.im.paste(c,(WX,WY))
a_hook=s1; a_end=s6
def end(cv,t):
    b=prog(t,0.3,1.2)
    cv.im.paste(logo.resize((170,170)),(W//2-85,110))
    cv.t(W//2,400,"ALIGN",140,True,C["text"],"mm",int(255*b))
    cv.t(W//2,530,"align-app-sage.vercel.app",70,True,C["green"],"mm",int(255*b))
    cv.t(W//2,680,"ภัทรา บุรารักษ์",64,True,C["text"],"mm",int(255*prog(t,1.0,2.0)))
    cv.t(W//2,760,"สาขาวิชาการสื่อสารสื่อใหม่ คณะบริหารธุรกิจและนิเทศศาสตร์",42,False,C["sub"],"mm",int(255*prog(t,1.0,2.0)))
    cv.t(W//2,820,"มหาวิทยาลัยพะเยา",42,False,C["sub"],"mm",int(255*prog(t,1.0,2.0)))
def word_scene(cv,t):
    # hold on the letterhead/title (big), then zoom out to the whole page, landing at t=6 (=48s)
    im=IM["word"]; sw,sh=im.size
    s0=WW/sw; s1=(WH*0.98)/sh
    p=ease((t-3.0)/3.0)
    s=s0*((s1/s0)**p)
    iw,ih=int(sw*s),int(sh*s)
    img=im.resize((iw,ih),Image.LANCZOS)
    canvas=Image.new("RGB",(WW,WH),C["white"])
    x=(WW-iw)//2
    ytop=0; ymid=(WH-ih)//2
    y=int(ytop+(ymid-ytop)*p) if ih<WH else 0
    canvas.paste(img,(x,y))
    cv.box(WX-8,WY-8,WW+16,WH+16,fill=C["surf"],outline=C["line"],r=22)
    cv.im.paste(canvas,(WX,WY))
SCN=[(0,4,lambda cv,t:shot(cv,"hero",t,4,(0.4,0.35),(0.4,0.5),1.0,1.15)),
 (4,10,lambda cv,t:s1(cv,t*1.2)),
 (10,18,lambda cv,t:shot(cv,"dash",t,8,(0.5,0.3),(0.5,0.75),1.0,1.45)),
 (18,26,lambda cv,t:shot(cv,"clo",t,8,(0.45,0.3),(0.45,0.58),1.1,1.45)),
 (26,34,lambda cv,t:shot(cv,"syl",t,8,(0.5,0.4),(0.4,0.82),1.0,1.4)),
 (34,42,lambda cv,t:shot(cv,"map",t,8,(0.4,0.4),(0.4,0.55),1.0,1.25)),
 (42,52,word_scene),
 (52,60,end)]
SUB=[(0.3,3.7,"ALIGN — ระบบติดตามความสอดคล้อง CLO/PLO"),(10.3,17.7,"ALIGN บอกความคืบหน้าของวิชาและหลักสูตรได้ทันที"),(18.3,25.7,"AI เสนอ PLO — อาจารย์เลือกยืนยันเอง"),(26.3,33.7,"อัปโหลด syllabus ระบบดึง CLO และ PLO ให้"),(34.3,41.7,"เห็นหลักฐานรายสัปดาห์ของทุก CLO"),(42.3,51.7,"ออกเอกสารหลักฐาน Word ได้ทันที")]
out="/tmp/clip/frames2"; os.makedirs(out,exist_ok=True)
for n in range(FPS*60):
    t=n/FPS
    for (a,b,fn) in SCN:
        if a<=t<b: tl=t-a; f=fn; lo=a; hi=b; break
    cv=Cv(); f(cv,tl)
    for (a,b,s) in SUB:
        if a<=t<=b:
            w=cv.d.textlength(s,font=F(52,True)); cv.box(W//2-w/2-40,H-130,w+80,90,fill=(30,26,22),r=16,alpha=215); cv.t(W//2,H-85,s,52,True,C["white"],"mm")
    fade=min(1,(t-lo)/0.12,(hi-t)/0.12 if hi<60 else 1)
    img=cv.im
    if fade<1: img=Image.blend(Image.new("RGB",(W,H),C["bg"]),img,max(0,fade))
    img.save(f"{out}/f{n:04d}.jpg",quality=88)
print("ok")
