import { redirect, notFound } from "next/navigation";
import { adminDb } from "@/lib/firebase/admin";
import { getCurrentUser } from "@/lib/auth/session";
import { CurriculumTag, PageShell, PageTitle, TextLink } from "@/components/ui";
import { EditTeachingRecordForm } from "./edit-form";

export const dynamic = "force-dynamic";

export default async function EditTeachingRecordPage({
  params,
}: {
  params: Promise<{ curriculumId: string; code: string; recordId: string }>;
}) {
  const { curriculumId, code, recordId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.account_status !== "approved") redirect("/account-status");

  const courseSnap = await adminDb.collection("curricula").doc(curriculumId).collection("courses").doc(code).get();
  const recordSnap = await adminDb.collection("teaching_records").doc(recordId).get();
  if (!courseSnap.exists || !recordSnap.exists) notFound();
  const course = courseSnap.data() as { name: string; instructor_id: string };
  const record = recordSnap.data() as {
    course_id: string;
    curriculum_id: string;
    is_deleted: boolean;
    topic: string;
    week_no: number;
    taught_at: string;
    semester: string;
    academic_year: number;
  };
  if (user.effectiveRole !== "instructor" || user.uid !== course.instructor_id) redirect("/courses");
  if (record.course_id !== code || record.curriculum_id !== curriculumId || record.is_deleted) notFound();

  const evidenceSnap = await adminDb
    .collection("evidence")
    .where("teaching_record_id", "==", recordId)
    .where("is_deleted", "==", false)
    .get();
  const evidence = evidenceSnap.docs.map((d) => ({ id: d.id, fileName: (d.data() as { file_name: string }).file_name }));

  const today = new Date().toISOString().slice(0, 10);

  return (
    <PageShell width="md">
      <div className="flex items-center gap-3">
        <PageTitle>แก้ไขบันทึกการสอน</PageTitle>
        <CurriculumTag id={curriculumId} />
      </div>
      <p className="mt-1 text-body-sm text-text-secondary">
        {code} — {course.name}
      </p>

      <div className="mt-6">
        <EditTeachingRecordForm
          curriculumId={curriculumId}
          code={code}
          recordId={recordId}
          today={today}
          initial={{
            week: record.week_no,
            taughtAt: record.taught_at,
            topic: record.topic,
            semester: record.semester,
            academicYear: record.academic_year,
          }}
          evidence={evidence}
        />
      </div>

      <div className="mt-8">
        <TextLink href={`/courses/${curriculumId}/${code}/teaching-records`}>&larr; กลับไปรายการบันทึกการสอน</TextLink>
      </div>
    </PageShell>
  );
}
