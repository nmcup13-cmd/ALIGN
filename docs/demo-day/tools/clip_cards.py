from PIL import Image, ImageDraw, ImageFont
import math, os, sys
W,H=1920,1080; FPS=15; DUR=60
FD="/sessions/sweet-hopeful-shannon/mnt/uploads/"
REG=FD+"THSarabunNew.ttf"; BLD=FD+"THSarabunNew Bold.ttf"
LOGO="/sessions/sweet-hopeful-shannon/mnt/mfu/align/align-app/public/nmc-logo.jpg"
BIRD="/sessions/sweet-hopeful-shannon/mnt/mfu/align/align-app/public/nmc-logo-bird.png"
C=dict(bg=(246,242,234),surf=(253,251,247),line=(226,217,200),text=(43,38,32),sub=(107,98,85),
 green=(91,110,79),greent=(232,236,226),draft=(184,134,60),draftt=(243,230,206),gap=(166,93,69),gapt=(245,227,220),white=(255,255,255))
_f={}
def F(sz,b=False):
    k=(sz,b)
    if k not in _f: _f[k]=ImageFont.truetype(BLD if b else REG,int(sz*1.3),layout_engine=ImageFont.Layout.RAQM)
    return _f[k]
def ck(cv,cx,cy,sz,col):
    cv.d.line([(cx-sz,cy),(cx-sz*0.3,cy+sz*0.7),(cx+sz,cy-sz*0.7)],fill=col,width=max(5,int(sz*0.35)),joint="curve")
def ease(t): t=max(0,min(1,t)); return t*t*(3-2*t)
def prog(t,a,b): return ease((t-a)/(b-a))
logo=Image.open(LOGO).convert("RGB").resize((120,120))
bird=Image.open(BIRD).convert("RGBA"); bh=900; bird=bird.resize((int(bird.width*bh/bird.height),bh))
a=bird.split()[3].point(lambda v:int(v*0.13)); bird.putalpha(a)

class Cv:
    def __init__(s):
        s.im=Image.new("RGB",(W,H),C["bg"]); s.im.paste(bird,(0,H-bh),bird); s.d=ImageDraw.Draw(s.im,"RGBA")
    def box(s,x,y,w,h,fill=None,outline=None,r=18,dash=False,width=3,alpha=255):
        f=None if fill is None else fill+(alpha,)
        s.d.rounded_rectangle([x,y,x+w,y+h],radius=r,fill=f,outline=None if outline is None else outline+(alpha,),width=width)
        if dash and outline:
            # overdraw gaps to look dashed
            n=int((w+h)/24)
            for i in range(0,int(2*(w+h)),28):
                pass
    def t(s,x,y,txt,sz=36,b=False,col=None,anchor="la",alpha=255):
        s.d.text((x,y),txt,font=F(sz,b),fill=(col or C["text"])+(alpha,),anchor=anchor)
def dashed(cv,x,y,w,h,col,r=16,seg=14,gap=9,width=3):
    for (x1,y1,x2,y2) in [(x+r,y,x+w-r,y),(x+r,y+h,x+w-r,y+h),(x,y+r,x,y+h-r),(x+w,y+r,x+w,y+h-r)]:
        L=max(abs(x2-x1),abs(y2-y1)); n=int(L//(seg+gap))+1
        for i in range(n):
            s0=i*(seg+gap); s1=min(L,s0+seg)
            if s0>=L: break
            fx=lambda p:(x1+(x2-x1)*p/L, y1+(y2-y1)*p/L)
            cv.d.line([fx(s0),fx(s1)],fill=col,width=width)
    for (bx,by,a0) in [(x+r,y+r,180),(x+w-r,y+r,270),(x+w-r,y+h-r,0),(x+r,y+h-r,90)]:
        cv.d.arc([bx-r,by-r,bx+r,by+r],a0,a0+90,fill=col,width=width)
def header(cv,t,title):
    cv.box(0,0,W,96,fill=C["surf"],r=0); cv.d.line([(0,96),(W,96)],fill=C["line"],width=2)
    cv.im.paste(logo.resize((72,72)),(36,12)); cv.t(124,48,"ALIGN",44,True,anchor="lm")
    cv.t(300,50,"สาขา New Media Communication",30,False,C["sub"],"lm")
    cv.t(W-48,48,title,32,True,C["green"],"rm")
def card(cv,x,y,w,h,alpha=255,fill=None):
    cv.box(x,y,w,h,fill=fill or C["surf"],outline=C["line"],alpha=alpha)

def s1(cv,t):
    a1=prog(t,0.3,1.2); a2=prog(t,3.2,4.2)
    cv.t(W//2,H//2-90,"CLO ไหนยังไม่มีหลักฐาน?",120,True,C["text"],"mm",int(255*a1))
    cv.t(W//2,H//2+60,"รู้ตอนปลายภาค… ช้าไปแล้ว",96,True,C["gap"],"mm",int(255*a2))
    cv.im.paste(logo.resize((90,90)),(W//2-45,H-220))
def s2(cv,t):
    header(cv,t,"แดชบอร์ดอาจารย์")
    kp=[("% ความสอดคล้องรวม","67%",C["green"]),("CLO ยืนยันแล้ว","8/12",C["text"]),("ผล AI รอยืนยัน","3",C["draft"]),("CLO ยังไม่มีหลักฐาน","4",C["gap"]),("สัปดาห์ที่บันทึกแล้ว","6/15",C["text"])]
    for i,(l,v,c) in enumerate(kp):
        a=prog(t,0.2+i*0.35,0.9+i*0.35); y=150+int((1-a)*30)
        x=70+i*358; card(cv,x,y,330,170,int(255*a)); cv.t(x+24,y+22,l,30,False,C["sub"],alpha=int(255*a)); cv.t(x+24,y+70,v,84,True,c,alpha=int(255*a))
    a=prog(t,2.4,3.2); cv.t(70,370,"ต้องทำต่อ",44,True,alpha=int(255*a))
    todos=[("วิชาตัวอย่าง: มีผล AI รอยืนยัน 3 รายการ","ตรวจและยืนยัน"),("วิชาตัวอย่าง: 4 CLO ยังไม่มีหลักฐานยืนยัน","บันทึกการสอนเพิ่ม")]
    for i,(tx,cta) in enumerate(todos):
        a=prog(t,3.0+i*0.5,3.8+i*0.5); y=440+i*100
        card(cv,70,y,1780,84,int(255*a)); cv.t(104,y+42,tx,34,False,alpha=int(255*a),anchor="lm")
        cv.box(1560,y+14,260,56,fill=C["bg"],outline=C["line"],r=12,alpha=int(255*a)); cv.t(1690,y+42,cta,28,True,anchor="mm",alpha=int(255*a))
    cv.t(70,670,"สัปดาห์ 1–17",44,True,alpha=int(255*prog(t,5,5.8)))
    st=["c","c","c","p","c","c","c","c","x","e","e","e","e","e","e","e","x"]
    # actual: confirmed 1-6, pending 7, empty rest, 9 & 17 exam
    st=["c","c","c","c","c","p","e","e","x","e","e","e","e","e","e","e","x"]
    for i in range(17):
        a=prog(t,5.2+i*0.12,5.7+i*0.12); x=70+i*104; y=750
        s=st[i]
        if s=="c": cv.box(x,y,92,92,fill=C["green"],r=12,alpha=int(255*a)); col=C["white"]
        elif s=="p": cv.box(x,y,92,92,fill=C["draftt"],r=12,alpha=int(255*a)); dashed(cv,x,y,92,92,C["draft"],12); col=C["sub"]
        elif s=="x": cv.box(x,y,92,92,fill=(226,217,200),r=12,alpha=int(255*a)); col=C["sub"]
        else: cv.box(x,y,92,92,fill=C["surf"],outline=C["line"],r=12,alpha=int(255*a)); col=C["sub"]
        cv.t(x+46,y+46,str(i+1),38,True,col,"mm",int(255*a))
    cv.t(70,870,"เขียว = ยืนยันแล้ว    เหลืองเส้นประ = รอยืนยัน    เทา = สัปดาห์สอบ (9, 17)",30,False,C["sub"],alpha=int(255*prog(t,8,8.8)))
def s3(cv,t):
    header(cv,t,"บันทึกการสอน")
    card(cv,360,150,1200,760)
    cv.t(420,190,"บันทึกการสอน — สัปดาห์ที่ 7",52,True)
    def field(y,label,val,a0,a1):
        cv.t(420,y,label,30,False,C["sub"]); cv.box(420,y+44,1080,70,fill=C["bg"],outline=C["line"],r=12)
        n=int(len(val)*prog(t,a0,a1)); cv.t(444,y+79,val[:n],38,False,anchor="lm")
    field(260,"สัปดาห์ที่สอน","7",0.4,0.8)
    field(400,"หัวข้อการสอน","การเล่าเรื่องด้วยสื่อใหม่และจริยธรรมการนำเสนอ",1.0,4.5)
    a=prog(t,5.0,5.8)
    cv.t(420,560,"แนบไฟล์หลักฐาน",30,False,C["sub"])
    if a>0:
        cv.box(420,610,520,70,fill=C["greent"],outline=C["green"],r=12,alpha=int(255*a)); cv.t(450,645,"หลักฐาน-สัปดาห์7.pdf",34,False,C["green"],"lm",int(255*a))
    pressed=t>7.4
    cv.box(420,760,640,90,fill=C["green"] if not pressed else (70,86,60),r=16); cv.t(740,805,"บันทึกและให้ AI ประมวลผล",40,True,C["white"],"mm")
    if t>7.4:
        dots="."*(1+int((t-7.4)*3)%3)
        cv.box(1080,760,420,90,fill=C["draftt"],r=16); dashed(cv,1080,760,420,90,C["draft"],16); cv.t(1290,805,"AI กำลังประมวลผล"+dots,34,True,C["draft"],"mm")
def s4(cv,t):
    header(cv,t,"ตรวจและยืนยันผล AI")
    cv.t(70,140,"ผลจับคู่ CLO — สัปดาห์ที่ 7",52,True)
    rows=[("CLO2","วิเคราะห์และสร้างเนื้อหาสื่อใหม่","92%","PLO3"),("CLO4","คำนึงถึงจริยธรรมในการสื่อสาร","85%","PLO2"),("CLO1","อธิบายแนวคิดสื่อใหม่","61%","PLO1")]
    for i,(c,d,p,pl) in enumerate(rows):
        a=prog(t,0.4+i*0.5,1.1+i*0.5); y=250+i*210
        conf=(i==0 and t>5.5) or (i==1 and t>8.0)
        x=90
        if conf:
            cv.box(x,y,1740,180,fill=C["greent"],outline=C["green"],alpha=int(255*a))
        else:
            cv.box(x,y,1740,180,fill=C["draftt"],alpha=int(255*a)); dashed(cv,x,y,1740,180,C["draft"])
        cv.t(x+34,y+30,c,44,True,C["green"] if conf else C["draft"],alpha=int(255*a)); cv.t(x+34,y+98,d,36,False,alpha=int(255*a))
        cv.t(x+950,y+36,f"ความมั่นใจ {p}  ·  เชื่อมโยง {pl}",32,False,C["sub"],alpha=int(255*a))
        bx=x+1390
        if conf:
            cv.box(bx,y+50,300,80,fill=C["green"],r=14); ck(cv,bx+60,y+90,16,C["white"]); cv.t(bx+190,y+90,"ยืนยันแล้ว",36,True,C["white"],"mm")
        else:
            cv.box(bx,y+50,300,80,fill=C["surf"],outline=C["green"],r=14,alpha=int(255*a))
            cv.t(bx+150,y+90,"ยืนยัน",36,True,C["green"],"mm",int(255*a))
    if 4.6<t<5.5:
        cx=1090+300*0.5+30; cv.d.ellipse([cx-18,300-18+ (5.5-t)*0,cx+18,336],outline=C["green"]+(200,),width=4)
    cv.t(90,900,"AI เป็นผู้เสนอ — นับผลเมื่ออาจารย์ยืนยันเท่านั้น",40,True,C["draft"],alpha=int(255*prog(t,2.5,3.2)))
def s5(cv,t):
    header(cv,t,"แผนที่ CLO × สัปดาห์")
    cv.t(70,130,"CLO ไหนมีหลักฐานในสัปดาห์ใด",52,True)
    clos=["CLO1","CLO2","CLO3","CLO4"]; wk=[1,2,3,4,5,6,7,8,10,11,12]
    data={"CLO1":{1,2,3,5},"CLO2":{2,4,6,7},"CLO3":{},"CLO4":{6,7}}
    x0=300; y0=260; cw=125; rh=120
    for j,w in enumerate(wk): cv.t(x0+j*cw+cw//2,y0-40,f"ส.{w}",28,True,C["sub"],"mm")
    for i,c in enumerate(clos):
        a=prog(t,0.3+i*0.4,0.9+i*0.4); y=y0+i*rh
        cv.t(70,y+rh//2-10,c,44,True,C["green"] if data[c] else C["gap"],"lm",int(255*a))
        for j,w in enumerate(wk):
            x=x0+j*cw
            if w in data[c]: cv.box(x+8,y+10,cw-16,rh-20,fill=C["green"],r=12,alpha=int(255*a)); ck(cv,x+cw//2,y+rh//2-8,18,C["white"])
            else: cv.box(x+8,y+10,cw-16,rh-20,fill=C["surf"],outline=C["line"],r=12,alpha=int(255*a)); cv.t(x+cw//2,y+rh//2-10,"—",36,False,C["line"],"mm",int(255*a))
    a=prog(t,3.5,4.5)
    if a>0:
        pulse=0.5+0.5*math.sin(t*5)
        cv.box(60,y0+2*rh+4,1700,rh-8,outline=C["gap"],r=16,width=int(4+3*pulse),alpha=int(255*a))
        cv.box(300,y0+4*rh+40,1100,100,fill=C["gapt"],outline=C["gap"],alpha=int(255*a))
        cv.t(850,y0+4*rh+90,"CLO3 ยังไม่มีหลักฐานยืนยัน — รู้ก่อนปลายภาค",40,True,C["gap"],"mm",int(255*a))
def s6(cv,t):
    a=prog(t,0.3,1.2); b=prog(t,2.6,3.6)
    x=W//2-420; y=170
    cv.box(x,y,380,500,fill=C["white"],outline=C["line"],alpha=int(255*a))
    cv.box(x,y,380,80,fill=(43,87,154),r=18,alpha=int(255*a)); cv.t(x+40,y+40,"W   เอกสาร Word",34,True,C["white"],"lm",int(255*a))
    for i in range(7): cv.box(x+40,y+130+i*48,300-(i%3)*60,16,fill=C["line"],r=8,alpha=int(255*a))
    cv.t(x+190,y+470,"สรุปความสอดคล้อง CLO/PLO",26,False,C["sub"],"mm",int(255*a))
    cv.t(W//2+120,y+120,"ออกเอกสารหลักฐาน",76,True,C["text"],"lm",int(255*a))
    cv.t(W//2+120,y+220,"ได้ในคลิกเดียว",76,True,C["green"],"lm",int(255*a))
    cv.im.paste(logo,(W//2-60,H-380))
    cv.t(W//2,H-230,"ALIGN",110,True,C["text"],"mm",int(255*b))
    cv.t(W//2,H-140,"align-app-sage.vercel.app",56,True,C["green"],"mm",int(255*b))
    cv.t(W//2,H-80,"หลักสูตรการสื่อสารสื่อใหม่ คณะบริหารธุรกิจและนิเทศศาสตร์ มหาวิทยาลัยพะเยา",32,False,C["sub"],"mm",int(255*b))
SC=[(0,8,s1),(8,18,s2),(18,30,s3),(30,42,s4),(42,52,s5),(52,60,s6)]
SUB=[(0.5,7.5,"CLO ไหนยังไม่มีหลักฐาน? รู้ตอนปลายภาค... ช้าไปแล้ว"),(8,17.5,"ALIGN บอกตั้งแต่ระหว่างเทอม"),(18,29.5,"บันทึกการสอนตามปกติ แนบหลักฐาน"),(30,41.5,"AI เสนอ อาจารย์ยืนยัน"),(42,51.5,"เห็นช่องว่างทันที"),(52,59.5,"ออกเอกสารหลักฐานได้เลย")]
out="/tmp/clip/frames"; os.makedirs(out,exist_ok=True)
N=FPS*DUR
for n in range(N):
    t=n/FPS
    for (a,b,fn) in SC:
        if a<=t<b: tl=t-a; f=fn; lo=a; hi=b; break
    cv=Cv(); f(cv,tl)
    for (a,b,s) in SUB:
        if a<=t<=b and f is not s1 and f is not s6:
            w=cv.d.textlength(s,font=F(52,True)); cv.box(W//2-w/2-40,H-120,w+80,90,fill=(30,26,22),r=16,alpha=205); cv.t(W//2,H-75,s,52,True,C["white"],"mm")
    # fade in/out at scene edges
    fade=min(1,(t-lo)/0.35,(hi-t)/0.35 if hi<60 else 1)
    img=cv.im
    if fade<1: img=Image.blend(Image.new("RGB",(W,H),C["bg"]),img,max(0,fade))
    img.save(f"{out}/f{n:04d}.jpg",quality=88)
print("done",N)
