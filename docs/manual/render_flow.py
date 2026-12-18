from PIL import Image, ImageDraw, ImageFont
from pythainlp.tokenize import word_tokenize
import sys

S = 2
W, H = 1400, 990
FD = "/tmp/pw/node_modules/@expo-google-fonts/noto-sans-thai/"
REG = FD + "400Regular/NotoSansThai_400Regular.ttf"
BLD = FD + "700Bold/NotoSansThai_700Bold.ttf"

C = dict(bg="#F6F2EA", surface="#FDFBF7", line="#E2D9C8", text="#2B2620", sub="#6B6255",
         green="#5B6E4F", greent="#E8ECE2", draft="#B8863C", draftt="#F3E6CE",
         gap="#A65D45", gapt="#F5E3DC", adm="#6E7B8B", admt="#E9EDF1", white="#FFFFFF")

img = Image.new("RGB", (W * S, H * S), C["bg"])
d = ImageDraw.Draw(img)
_fc = {}


def font(sz, bold=False):
    k = (sz, bold)
    if k not in _fc:
        _fc[k] = ImageFont.truetype(BLD if bold else REG, int(sz * S), layout_engine=ImageFont.Layout.RAQM)
    return _fc[k]


def tw(t, f):
    return f.getlength(t) / S


def wrap(text, f, maxw):
    toks = []
    for t in word_tokenize(text, engine="newmm", keep_whitespace=True):
        toks.append(t)
    lines, cur = [], ""
    for t in toks:
        if tw(cur + t, f) <= maxw or not cur.strip():
            cur += t
        else:
            lines.append(cur.rstrip())
            cur = t.lstrip()
    if cur.strip():
        lines.append(cur.rstrip())
    return lines


def rr(x, y, w, h, r, fill=None, outline=None, width=2, dash=False):
    box = [x * S, y * S, (x + w) * S, (y + h) * S]
    if not dash:
        d.rounded_rectangle(box, r * S, fill=fill, outline=outline, width=int(width * S))
        return
    if fill:
        d.rounded_rectangle(box, r * S, fill=fill)
    # dashed outline: draw dashes along the straight edges (corners kept solid-ish)
    dl, gp = 7 * S, 4 * S
    x0, y0, x1, y1 = box
    wd = int(width * S)
    def hline(xa, xb, yy):
        xx = xa
        while xx < xb:
            d.line([(xx, yy), (min(xx + dl, xb), yy)], fill=outline, width=wd)
            xx += dl + gp
    def vline(yy0, yy1, xx):
        yy = yy0
        while yy < yy1:
            d.line([(xx, yy), (xx, min(yy + dl, yy1))], fill=outline, width=wd)
            yy += dl + gp
    rs = r * S
    hline(x0 + rs, x1 - rs, y0 + wd // 2)
    hline(x0 + rs, x1 - rs, y1 - wd // 2)
    vline(y0 + rs, y1 - rs, x0 + wd // 2)
    vline(y0 + rs, y1 - rs, x1 - wd // 2)
    for (cx, cy, a) in [(x0 + rs, y0 + rs, 180), (x1 - rs, y0 + rs, 270), (x1 - rs, y1 - rs, 0), (x0 + rs, y1 - rs, 90)]:
        d.arc([cx - rs, cy - rs, cx + rs, cy + rs], a, a + 90, fill=outline, width=wd)


def text(x, y, t, f, fill):
    d.text((x * S, y * S), t, font=f, fill=fill, anchor="la")


STYLES = {
    "once": dict(fill=C["white"], out=C["green"], dash=False, num=C["green"]),
    "norm": dict(fill=C["greent"], out=C["green"], dash=False, num=C["green"]),
    "ai": dict(fill=C["draftt"], out=C["draft"], dash=True, num=C["draft"]),
    "adm": dict(fill=C["admt"], out=C["adm"], dash=False, num=C["adm"]),
    "admai": dict(fill=C["draftt"], out=C["draft"], dash=True, num=C["draft"]),
}

TF, DF, LH = 15.5, 12.5, 1.55


def arrow(cx, cy):
    x0, x1 = cx - 9, cx + 9
    d.line([(x0 * S, cy * S), ((x1 - 4) * S, cy * S)], fill=C["sub"], width=int(3 * S))
    d.polygon([((x1 - 8) * S, (cy - 6) * S), (x1 * S, cy * S), ((x1 - 8) * S, (cy + 6) * S)], fill=C["sub"])


def lane(y, pill, title, steps, sides, pillc, border):
    x, w = 24, W - 48
    pad = 14
    # measure
    k = len(steps)
    gap = 26
    sw = (w - 2 * pad - (k - 1) * gap) / k
    ftt, fd = font(TF, True), font(DF)
    meas = []
    for (n, t, desc, st) in steps:
        tl = wrap(t, ftt, sw - 20)
        dl = wrap(desc, fd, sw - 20)
        meas.append((tl, dl))
    sh = max(len(a) * TF * LH + len(b) * DF * LH for a, b in meas) + 30
    # sides
    nsd = len(sides)
    sdw = (w - 2 * pad - (nsd - 1) * 10) / nsd
    fs = font(12)
    sl = [wrap(t, fs, sdw - 18) for (_, t, _) in sides]
    sdh = max(len(l) for l in sl) * 12 * LH + 10
    total = 14 + 24 + sh + 8 + sdh + 12
    rr(x, y, w, total, 12, fill=C["surface"], outline=border, width=2)
    # header
    pf = font(12.5, True)
    pw = tw(pill, pf) + 24
    rr(x + pad, y + 10, pw, 22, 11, fill=pillc)
    text(x + pad + 12, y + 12, pill, pf, C["white"])
    text(x + pad + pw + 10, y + 11, title, font(14, True), pillc if pillc != C["draft"] else C["green"])
    # steps
    sy = y + 44
    for i, ((n, t, desc, st), (tl, dl)) in enumerate(zip(steps, meas)):
        sx = x + pad + i * (sw + gap)
        s = STYLES[st]
        rr(sx, sy, sw, sh, 10, fill=s["fill"], outline=s["out"], width=2, dash=s["dash"])
        # number badge
        d.ellipse([(sx + 10) * S, (sy - 10) * S, (sx + 34) * S, (sy + 14) * S], fill=s["num"])
        d.text(((sx + 22) * S, (sy + 2) * S), str(n), font=font(13, True), fill=C["white"], anchor="mm")
        ty = sy + 12
        for ln in tl:
            text(sx + 10, ty, ln, ftt, C["text"])
            ty += TF * LH
        ty += 2
        for ln in dl:
            text(sx + 10, ty, ln, fd, C["sub"])
            ty += DF * LH
        if i < k - 1:
            arrow(sx + sw + gap / 2, sy + sh / 2)
    # sides
    sy2 = sy + sh + 8
    for i, ((kind, t, bold), ls) in enumerate(zip(sides, sl)):
        sx = x + pad + i * (sdw + 10)
        if kind == "fix":
            rr(sx, sy2, sdw, sdh, 8, fill=C["gapt"], outline=C["gap"], width=1.5)
        elif kind == "admin":
            rr(sx, sy2, sdw, sdh, 8, fill=C["white"], outline=C["sub"], width=1.5, dash=True)
        else:
            rr(sx, sy2, sdw, sdh, 8, fill=C["white"], outline=C["line"], width=1.5)
        ty = sy2 + 5
        for j, ln in enumerate(ls):
            text(sx + 9, ty, ln, fs, C["text"])
            ty += 12 * LH
    return y + total


# ---------- header
text(24, 14, "ALIGN", font(34, True), C["text"])
text(24 + tw("ALIGN", font(34, True)) + 14, 28, "ขั้นตอนใช้งาน อาจารย์ผู้สอน และ ผู้บริหารหลักสูตร", font(17), C["sub"])
uf = font(15, True)
text(W - 24 - tw("align-app-sage.vercel.app", uf), 26, "align-app-sage.vercel.app", uf, C["green"])
d.line([(24 * S, 62 * S), ((W - 24) * S, 62 * S)], fill=C["green"], width=int(2.5 * S))

y = 74
y = lane(y, "ทำครั้งเดียว", "ตั้งต้นใช้งาน (ต่อรายวิชา)", [
    (1, "สมัครใช้งาน", "กรอกชื่อ อีเมล รหัสผ่าน แล้วรอผู้บริหารหลักสูตรอนุมัติ", "once"),
    (2, "เข้าสู่ระบบ", "ล็อกอินด้วยอีเมลและรหัสผ่านเมื่อได้รับอนุมัติ", "norm"),
    (3, "เพิ่มรายวิชา", "เมนู “รายวิชา” > เพิ่มรายวิชาใหม่ > เลือกหลักสูตรและวิชา", "norm"),
    (4, "ใส่ CLO และผูก PLO", "“วิเคราะห์ความสอดคล้อง CLO และ PLO” > พิมพ์เอง หรืออัปโหลด syllabus (.docx) แล้วกด “ดึง CLO และ PLO จากไฟล์” > คลิกชิป PLO ให้เป็นสีเขียว (ผูกแล้ว)", "norm"),
], [("admin", "ผู้บริหารหลักสูตรเป็นผู้อนุมัติบัญชีที่หน้า “จัดการบัญชีผู้ใช้”", 0),
    ("info", "ต้องผูก CLO–PLO อย่างน้อย 1 คู่ จึงจะขึ้นปุ่ม “บันทึกการสอน”", 0)], C["green"], C["line"])

# connector pill
y += 5
pf = font(13, True)
t = "ถัดไป ทำซ้ำทุกสัปดาห์ที่สอน"
pw = tw(t, pf) + 40
px = (W - pw) / 2
rr(px, y, pw, 22, 11, fill=C["surface"], outline=C["line"], width=2)
d.polygon([((px + 16) * S, (y + 7) * S), ((px + 26) * S, (y + 7) * S), ((px + 21) * S, (y + 15) * S)], fill=C["sub"])
text(px + 32, y + 2, t, pf, C["text"])
y += 27

y = lane(y, "ทำทุกสัปดาห์", "บันทึกการสอน > AI > ยืนยัน", [
    (5, "บันทึกการสอน", "เลือกสัปดาห์ กรอกหัวข้อ แนบไฟล์หลักฐาน (ไม่เกิน 4MB)", "norm"),
    (6, "AI จับคู่ CLO/PLO", "กด “บันทึกและให้ AI ประมวลผล” ได้ผลเป็นร่าง (เส้นประ)", "ai"),
    (7, "อาจารย์ตรวจและยืนยัน", "กด ยืนยัน / แก้ไข / ปฏิเสธ ทีละรายการ หรือ “ยืนยันทั้งหมด”", "norm"),
    (8, "ดูผลและออกเอกสาร", "% ความสอดคล้อง, แผนที่ CLO x สัปดาห์, ดาวน์โหลด Word", "norm"),
], [("fix", "AI ไม่ตอบ? กด “ให้ AI ประมวลผลอีกครั้ง” ที่หน้าตรวจผล", 0),
    ("fix", "บันทึกผิด? รายวิชา > “ดู/แก้ไขบันทึกที่ผ่านมา” > แก้ไข หรือ ลบ", 0),
    ("info", "นับเฉพาะผลที่ “ยืนยันแล้ว” เข้า % ความสอดคล้อง", 0)], C["green"], C["line"])

y += 8
y = lane(y, "ผู้บริหารหลักสูตร", "งานของผู้ดูแลหลักสูตร (ตรวจสอบและกำกับภาพรวม)", [
    ("A", "ล็อกอิน", "บัญชีสร้างโดยผู้ดูแลระบบเท่านั้น (ไม่มีหน้าสมัคร)", "adm"),
    ("B", "อนุมัติบัญชีอาจารย์", "“จัดการบัญชีผู้ใช้” > อนุมัติ / ปฏิเสธ (เหตุผลไม่บังคับ)", "adm"),
    ("C", "จัดการ PLO", "แดชบอร์ด > “จัดการ PLO” เพิ่ม/แก้ PLO (ต้องมีก่อนอาจารย์ผูก CLO)", "adm"),
    ("D", "มอบหมายผู้สอน", "รายวิชา > ใส่ UID อาจารย์ > “บันทึกผู้สอน”", "adm"),
    ("E", "ติดตามแดชบอร์ด", "เลือกหลักสูตร กรองภาคเรียน/ปี ดู % รวม รายวิชา ระดับ PLO", "adm"),
    ("F", "AI สรุป + ออกเอกสาร", "“ให้ AI สรุปภาพรวมหลักสูตร” (ร่างให้ตรวจ) และดาวน์โหลดเอกสาร AUN-QA", "admai"),
], [("info", "สอนเองด้วย? สถานะบัญชี > “ดูในมุมมองอาจารย์ผู้สอน” แล้วทำตามขั้นตอน 3–8 (สลับกลับได้)", 0),
    ("info", "เห็นเฉพาะหลักสูตรที่ได้รับมอบหมาย และอนุมัติบัญชีของตนเองไม่ได้", 0)], C["adm"], C["adm"])

# footer
y += 12
d.line([(24 * S, y * S), ((W - 24) * S, y * S)], fill=C["line"], width=int(S))
y += 8
lf = font(12)
lx = 24
for fillc, outc, dash, label in [(C["greent"], C["green"], False, "อาจารย์ผู้สอน"), (C["admt"], C["adm"], False, "ผู้บริหารหลักสูตร"),
                                  (C["draftt"], C["draft"], True, "AI เสนอ (ร่าง ยังไม่นับผล)"), (C["gapt"], C["gap"], False, "แก้ปัญหา")]:
    rr(lx, y + 3, 20, 12, 3, fill=fillc, outline=outc, width=1.5, dash=dash)
    text(lx + 26, y, label, lf, C["sub"])
    lx += 26 + tw(label, lf) + 18
note = "สัปดาห์ที่ 9 และ 17 เป็นสัปดาห์สอบ ไม่ต้องบันทึกการสอน | ลืมรหัสผ่าน ติดต่อผู้ดูแลระบบ"
text(W - 24 - tw(note, lf), y, note, lf, C["sub"])
y += 22
print("content height", y, "of", H, file=sys.stderr)

final_h = int(y + 10)
out = img.crop((0, 0, W * S, final_h * S))
out.save(sys.argv[1], dpi=(200, 200))
print("saved", out.size, file=sys.stderr)
