# เครื่องมือสร้างคลิป/สไลด์ Demo Day

สคริปต์เหล่านี้ถูกเขียนและรันในสภาพแวดล้อมของ Claude (Linux) **พาธในไฟล์ยังเป็นพาธเดิม** (`/sessions/...`, `/tmp/...`) ต้องแก้ให้ตรงกับเครื่องคุณก่อนรัน

| ไฟล์ | หน้าที่ |
|---|---|
| `clip_cards.py` | ฟังก์ชันวาดการ์ด/ภาพ (ใช้ฟอนต์ TH Sarabun New + Pillow) — `clip_build.py` นำเข้ามาใช้ |
| `clip_build.py` | ประกอบเฟรมคลิป 60 วินาทีจากภาพหน้าจอจริงในโฟลเดอร์ uploads + ซับ → ได้ `frames2/*.jpg` |
| `clip_audio.py` | สังเคราะห์เพลงประกอบ 60 วินาที (numpy/scipy) ไม่ติดลิขสิทธิ์ → `music.wav` |
| `slides-template-en.html`, `slides-template-th.html` | แม่แบบสไลด์ 6 แผ่น 1920×1080 (มีตัวแทน `@@...@@` สำหรับฟอนต์/ภาพ/คลิป) |
| `slides_build_en.py`, `slides_build_th.py` | ฝังฟอนต์ ภาพ QR และคลิปลงแม่แบบ → ไฟล์สไลด์เดี่ยว |

ต้องมี: Python 3, `pillow numpy scipy fonttools brotli segno`, `ffmpeg`

ประกอบวิดีโอ (หลังได้เฟรมและเสียง):
```
ffmpeg -framerate 15 -i frames2/f%04d.jpg -i music.wav -c:v libx264 -pix_fmt yuv420p -crf 23 -r 30 -c:a aac -b:a 192k -shortest out.mp4
```

สเปกคลิปส่งงาน: MP4 1920×1080, ≤200 MB, 60–120 วิ (แนะนำ 60–70), มีซับ, เพลงไม่ติดลิขสิทธิ์ · ชื่อไฟล์ `RAISE2-ลำดับที่-ชื่อเล่นEN-ชื่อโปรเจกต์.mp4`
