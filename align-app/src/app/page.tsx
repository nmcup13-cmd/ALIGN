import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";

const STEPS = [
  { n: "01", label: "Syllabus", title: "อัปโหลด syllabus", body: "ดึงหัวข้อรายสัปดาห์ CLO และ PLO จากไฟล์ Word ของคณะ ลดการกรอกซ้ำ" },
  { n: "02", label: "Record", title: "บันทึกการสอน", body: "บันทึกรายสัปดาห์พร้อมแนบหลักฐาน แล้วให้ AI จับคู่กับ CLO/PLO" },
  { n: "03", label: "Verify", title: "อาจารย์ตรวจและยืนยัน", body: "ผลของ AI เป็นเพียงร่าง นับเข้าผลเมื่ออาจารย์ยืนยันเท่านั้น" },
  { n: "04", label: "Report", title: "ดูผลและออกเอกสาร", body: "แดชบอร์ดความสอดคล้องรายวิชา รายหลักสูตร และเอกสาร AUN-QA" },
];

const PRINCIPLES = [
  { k: "Confirmed", d: "ผลที่อาจารย์ยืนยันแล้ว", cls: "border-primary-green bg-primary-green" },
  { k: "AI draft", d: "AI เสนอ รอการตรวจ", cls: "border-dashed border-status-draft bg-status-draft-tint" },
  { k: "Gap", d: "CLO ที่ยังไม่มีหลักฐาน", cls: "border-status-gap bg-status-gap-tint" },
];

const btnPrimary =
  "inline-flex items-center justify-center rounded-md bg-primary-green px-6 py-3 text-body font-medium text-white shadow-card transition hover:bg-primary-green-dark";
const btnGhost =
  "inline-flex items-center justify-center rounded-md border border-border-strong bg-bg-surface px-6 py-3 text-body font-medium text-text-primary transition hover:border-primary-green hover:text-primary-green";

export const dynamic = "force-dynamic";

export default async function Home() {
  // Signed-in users skip the hero and go straight to their dashboard.
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");
  return (
    <main className="flex-1">
      {/* Hero */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-16 pt-12 sm:pt-20">
        <p className="inline-flex items-center gap-2 rounded-full border border-border-default bg-bg-surface px-3 py-1 text-caption text-text-secondary">
          <span className="h-2 w-2 rounded-full bg-primary-green" />
          CLO/PLO Alignment Tracker
        </p>

        <h1 className="mt-6 text-[2.5rem] font-semibold leading-[1.08] tracking-tight text-text-primary sm:text-[5.5rem]">
          ALIGN
        </h1>
        <p className="mt-2 max-w-3xl text-[1.75rem] font-medium leading-tight text-text-primary sm:text-[3.25rem]">
          Turn messy paperwork into{" "}
          <span className="text-primary-green underline decoration-status-draft decoration-4 underline-offset-8">
            clear, verifiable results.
          </span>
        </p>

        <p className="mt-8 max-w-2xl text-[1.0625rem] leading-relaxed text-text-secondary">
          ระบบติดตามความสอดคล้องของการเรียนการสอนที่สอดคล้องกับ CLO/PLO
          <br />
          <span className="font-medium text-text-primary">หลักสูตรการสื่อสารสื่อใหม่</span> คณะบริหารธุรกิจและนิเทศศาสตร์
          <br />
          มหาวิทยาลัยพะเยา
        </p>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link href="/login" className={btnPrimary}>
            เข้าสู่ระบบ
          </Link>
          <Link href="/register" className={btnGhost}>
            สมัครใช้งาน (อาจารย์ผู้สอน)
          </Link>
        </div>
      </section>

      {/* Legend: design language of the product */}
      <section className="mx-auto w-full max-w-6xl px-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {PRINCIPLES.map((p) => (
            <div key={p.k} className="flex items-center gap-4 rounded-lg border border-border-default bg-bg-surface/90 p-5">
              <span className={`h-9 w-14 shrink-0 rounded-md border-2 ${p.cls}`} />
              <div>
                <p className="font-mono text-body-sm font-medium text-text-primary">{p.k}</p>
                <p className="text-body-sm text-text-secondary">{p.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto w-full max-w-6xl px-5 py-14">
        <p className="text-caption font-medium uppercase tracking-widest text-text-secondary">How it works</p>
        <h2 className="mt-2 text-[1.75rem] font-semibold leading-tight text-text-primary sm:text-[2.25rem]">
          จากเอกสารที่กระจัดกระจาย สู่ผลที่ตรวจสอบได้
        </h2>
        <p className="mt-3 max-w-2xl text-body text-text-secondary">
          AI ช่วยจับคู่ แต่การตัดสินใจเป็นของอาจารย์เสมอ ทุกตัวเลขในแดชบอร์ดมาจากหลักฐานที่ยืนยันแล้ว
        </p>

        <ol className="mt-10 grid gap-4 sm:grid-cols-2">
          {STEPS.map((s) => (
            <li
              key={s.n}
              className="group rounded-lg border border-border-default bg-bg-surface/90 p-6 transition hover:-translate-y-0.5 hover:border-primary-green"
            >
              <p className="font-mono text-caption text-text-secondary">
                {s.n} / {s.label}
              </p>
              <h3 className="mt-3 text-h3 font-medium text-text-primary">{s.title}</h3>
              <p className="mt-2 text-body-sm leading-relaxed text-text-secondary">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-14">
        <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-border-default bg-primary-green-tint p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-h2 font-semibold text-text-primary">พร้อมเริ่มใช้งานแล้วหรือยัง</h2>
            <p className="mt-1 text-body-sm text-text-secondary">สมัครแล้วรอผู้บริหารหลักสูตรอนุมัติบัญชี</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/login" className={btnPrimary}>
              เข้าสู่ระบบ
            </Link>
            <Link href="/register" className={btnGhost}>
              สมัครใช้งาน
            </Link>
          </div>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-6xl border-t border-border-default px-5 py-8 text-caption text-text-secondary">
        ALIGN · หลักสูตรการสื่อสารสื่อใหม่ คณะบริหารธุรกิจและนิเทศศาสตร์ มหาวิทยาลัยพะเยา
      </footer>
    </main>
  );
}
