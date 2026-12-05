import { redirect, notFound } from "next/navigation";
import { adminDb } from "@/lib/firebase/admin";
import { getCurrentUser } from "@/lib/auth/session";
import { Button, CurriculumTag, Field, InfoNote, Input, PageShell, PageTitle, TextLink } from "@/components/ui";
import { updateSyllabus, uploadSyllabusFile, extractSyllabusDraft } from "./actions";
import { WEEKS, EXAM_WEEKS } from "@/lib/weeks";

export const dynamic = "force-dynamic";


export default async function CourseSyllabusPage({
  params,
}: {
  params: Promise<{ curriculumId: string; code: string }>;
}) {
  const { curriculumId, code } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.account_status !== "approved") redirect("/account-status");

  const curriculumRef = adminDb.collection("curricula").doc(curriculumId);
  const courseRef = curriculumRef.collection("courses").doc(code);
  const courseSnap = await courseRef.get();
  if (!courseSnap.exists) notFound();
  const course = courseSnap.data() as { name: string; instructor_id: string };

  if (user.effectiveRole !== "instructor" || user.uid !== course.instructor_id) {
    redirect("/courses");
  }

  const syllabusSnap = await courseRef.collection("syllabus").doc("main").get();
  const syllabusData = syllabusSnap.exists
    ? (syllabusSnap.data() as {
        content?: { week_no: number; topic: string }[];
        draft_content?: { week_no: number; topic: string }[];
        draft_error?: string;
        file_name?: string;
      })
    : {};
  const draft = syllabusData.draft_content;
  const content = draft ?? syllabusData.content ?? [];
  const fileName = syllabusData.file_name;
  const canExtract = !!fileName && /\.(pdf|docx)$/i.test(fileName);
  const topicByWeek = new Map(content.map((c) => [c.week_no, c.topic]));

  return (
    <PageShell width="md">
      <div className="flex items-center gap-3">
        <PageTitle>กำหนด Course Syllabus</PageTitle>
        <CurriculumTag id={curriculumId} />
      </div>
      <p className="mt-1 text-body-sm text-text-secondary">
        {code} — {course.name}
      </p>

      <InfoNote>
        หัวข้อรายสัปดาห์ด้านล่างใช้เป็นข้อมูลอ้างอิงให้ AI เปรียบเทียบกับบันทึกการสอนจริง อัปโหลดไฟล์ syllabus ฉบับทางการแล้วกด "ดึงหัวข้อรายสัปดาห์จากไฟล์" เพื่อเติมฟอร์มเป็นร่าง จากนั้นตรวจแก้และบันทึกเอง
      </InfoNote>

      <section className="mt-6 rounded-xl border border-border-default bg-bg-surface p-5">
        <h2 className="text-body font-semibold">ไฟล์ Syllabus ฉบับทางการ</h2>
        {fileName ? (
          <p className="mt-2 text-body-sm text-text-secondary">
            ไฟล์ปัจจุบัน:{" "}
            <a
              className="text-primary-green underline"
              href={`/courses/${curriculumId}/${code}/syllabus/file`}
            >
              {fileName}
            </a>{" "}
            (อัปโหลดใหม่จะแทนที่ไฟล์เดิม)
          </p>
        ) : (
          <p className="mt-2 text-body-sm text-text-secondary">ยังไม่มีไฟล์ — รองรับ PDF, DOC, DOCX ขนาดไม่เกิน 4MB</p>
        )}
        <form action={uploadSyllabusFile} className="mt-3 flex flex-wrap items-center gap-3">
          <input type="hidden" name="curriculum_id" value={curriculumId} />
          <input type="hidden" name="code" value={code} />
          <input type="file" name="syllabus_file" accept=".pdf,.doc,.docx" required />
          <Button type="submit" variant="primary">
            อัปโหลดไฟล์
          </Button>
        </form>

        {canExtract && (
          <form action={extractSyllabusDraft} className="mt-3">
            <input type="hidden" name="curriculum_id" value={curriculumId} />
            <input type="hidden" name="code" value={code} />
            <Button type="submit" variant="secondary">
              ดึงหัวข้อรายสัปดาห์จากไฟล์
            </Button>
            <span className="ml-3 text-caption text-text-secondary">
              DOCX อ่านจากตารางโดยตรง (แม่นที่สุด) · PDF ใช้ AI ช่วย ใช้เวลาไม่เกิน 1 นาที
            </span>
          </form>
        )}
        {syllabusData.draft_error && <p className="mt-3 text-body-sm text-status-gap">{syllabusData.draft_error}</p>}
      </section>

      {draft && (
        <div className="mt-6 rounded-md border-2 border-dashed border-status-draft bg-status-draft-tint p-4 text-body-sm">
          <b>ร่างจาก AI — ยังไม่ได้บันทึก</b> ตรวจและแก้หัวข้อด้านล่างให้ถูกต้อง แล้วกด "บันทึก Syllabus"
          (ข้อมูลเดิมจะไม่ถูกแทนที่จนกว่าจะกดบันทึก)
        </div>
      )}

      <form key={draft ? "draft" : "saved"} action={updateSyllabus} className="mt-6 flex flex-col gap-4">
        <input type="hidden" name="curriculum_id" value={curriculumId} />
        <input type="hidden" name="code" value={code} />

        {WEEKS.map((week) => (
          <Field key={week} label={`สัปดาห์ที่ ${week}`}>
            {EXAM_WEEKS[week] ? (
              <Input type="text" value={EXAM_WEEKS[week]} disabled readOnly />
            ) : (
              <Input
                type="text"
                name={`topic_${week}`}
                defaultValue={topicByWeek.get(week) ?? ""}
                placeholder="หัวข้อที่วางแผนสอน (เว้นว่างได้ถ้ายังไม่กำหนด)"
              />
            )}
          </Field>
        ))}

        <div>
          <Button type="submit" variant="primary">
            บันทึก Syllabus
          </Button>
        </div>
      </form>

      <div className="mt-8">
        <TextLink href={`/courses/${curriculumId}/${code}`}>&larr; กลับไปหน้าจัดการรายวิชา</TextLink>
      </div>
    </PageShell>
  );
}
