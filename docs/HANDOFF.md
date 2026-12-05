# ALIGN — Handoff (สรุปส่งมอบ ณ 5 ธ.ค. 2569)

เขียนไว้เพราะบัญชี Claude ที่ใช้พัฒนาจะถูกยกเลิก ไฟล์นี้บอกว่าอะไรเสร็จ อะไรค้าง และจะทำต่ออย่างไรโดยไม่ต้องพึ่ง Claude

## 1. สถานะ

| ส่วน | สถานะ |
|---|---|
| แอป (`align-app/`) | ใช้งานได้บน https://align-app-sage.vercel.app · dashboard, syllabus import, ผูก CLO–PLO, บันทึกการสอน, AI จับคู่, ยืนยันผล, export Word, แก้ชื่อตัวเอง, โลโก้/ฟอนต์ใหม่ |
| คู่มือ + flowchart | `docs/manual/` (ผู้ใช้, ผู้ดูแล, flowchart HTML/PNG) |
| Demo Day | `docs/demo-day/` คลิป 60 วิ, สไลด์ EN/TH (ฝังคลิป), บทพูด 3 นาที, เครื่องมือสร้างซ้ำ (`tools/`) |

## 2. ปัญหาที่ยังไม่ได้แก้ (ควรแก้ก่อนโชว์)

1. ~~เปอร์เซ็นต์เกิน 100%~~ **แก้แล้วในโค้ด** (`course-coverage.ts` นับจำนวนบันทึกการสอนที่ไม่ซ้ำต่อ CLO) — ต้อง deploy และเปิดดูหน้าภาพรวมวิชาเพื่อยืนยัน
2. **สรุป AI ใน Word ค้างตัวเลขเก่า** (เช่นวิชา 127323 บอก "0%") ไม่ใช่บั๊กโค้ด: Word ดึง "สรุปล่าสุด" ที่เคยสร้างไว้ตอนยังไม่มีผลยืนยัน (`overview_logs`) → แก้โดยเปิดหน้าภาพรวมวิชา กด **ให้ AI สรุปใหม่อีกครั้ง** แล้วค่อยดาวน์โหลด Word ใหม่ (ควรทำซ้ำทุกครั้งที่ยืนยันผลเพิ่ม)
3. **สไลด์ HTML ยังไม่เคยตรวจด้วยตาจริง** (`raise2-slides-v2*.html`) เปิดใน Chrome ตรวจทุกแผ่นและปุ่มเล่นคลิปที่แผ่น 4
4. **ชื่อไฟล์คลิปส่งงาน** `RAISE2-XX-NAN-ALIGN.mp4` ต้องเปลี่ยน XX เป็นลำดับที่ของตัวเอง ก่อนอัปโหลด Google Classroom (หัวข้อ M5 Final Showcase Video) ภายใน 16 ธ.ค. 23:59

## 3. ตั้งค่า/รหัสลับ (ไม่อยู่ใน git)

ไฟล์ `align-app/.env.local` (และ Environment Variables ใน Vercel) ต้องมีตัวแปรตาม `align-app/.env.example`:
`NEXT_PUBLIC_FIREBASE_*` (7 ตัว), `FIREBASE_SERVICE_ACCOUNT_KEY` (JSON บรรทัดเดียว), `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`
Vercel, GitHub, Firebase เป็นบัญชีส่วนตัว (ไม่ถูกยกเลิก) ดังนั้น URL เว็บและข้อมูลคงอยู่ · ถ้าคีย์ OpenRouter ผูกกับบัญชีที่ถูกยกเลิก ให้สร้างคีย์ใหม่ที่ https://openrouter.ai/keys แล้วอัปเดตใน Vercel + redeploy (ถ้าไม่ตั้ง AI จะไม่ทำงานบนเว็บจริง — เคยเกิดมาแล้ว)

## 4. รันในเครื่อง

```
cd align-app
npm install
npm run dev        # http://localhost:3000
npx tsc --noEmit && npx eslint src
```

seed ข้อมูลหลักสูตร/PLO: `node scripts/seed-curricula.mjs` และ `node scripts/seed-clo-plo.mjs` (ต้องมี `.env.local`)

## 5. Git

- ตั้ง hook ตรวจรหัสลับ: `git config core.hooksPath .githooks` (hook อาจเตือนผิดกับไฟล์ที่ฝังวิดีโอ base64 เช่นสไลด์ ใช้ `git commit --no-verify` เฉพาะกรณีนั้น)
- ถ้าเจอ `index.lock` / `HEAD.lock` ค้าง: ปิดโปรแกรม git อื่นทั้งหมด แล้วลบไฟล์ใน `.git\`
- สาขา `claude/*` เป็นงานจากการพัฒนาด้วย AI รอบก่อน ๆ

## 6. สร้างคลิป/สไลด์ซ้ำ

ดู `docs/demo-day/tools/README.md`
