import { redirect, notFound } from "next/navigation";
import { adminDb } from "@/lib/firebase/admin";
import { getCurrentUser } from "@/lib/auth/session";
import { Button, Card, CurriculumTag, EmptyState, PageShell, PageTitle, TextLink } from "@/components/ui";
import { deleteTeachingRecord } from "./actions";

export const dynamic = "force-dynamic";

interface RecordDoc {
  topic: string;
  week_no: number;
  taught_at: string;
  semester: string;
  academic_year: number;
}

// List of every (non-deleted) teaching record of a course — the way back to a past record:
// view/confirm its AI results, edit it, or delete it.
export default async function TeachingRecordsListPage({
  params,
}: {
  params: Promise<{ curriculumId: string; code: string }>;
}) {
  const { curriculumId, code } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.account_status !== "approved") redirect("/account-status");

  const courseSnap = await adminDb.collection("curricula").doc(curriculumId).collection("courses").doc(code).get();
  if (!courseSnap.exists) notFound();
  const course = courseSnap.data() as { name: string; instructor_id: string };
  if (user.effectiveRole !== "instructor" || user.uid !== course.instructor_id) redirect("/courses");

  const [recordsSnap, evidenceSnap] = await Promise.all([
    adminDb
      .collection("teaching_records")
      .where("course_id", "==", code)
      .where("curriculum_id", "==", curriculumId)
      .where("is_deleted", "==", false)
      .get(),
    adminDb
      .collection("evidence")
      .where("course_id", "==", code)
      .where("curriculum_id", "==", curriculumId)
      .where("is_deleted", "==", false)
      .get(),
  ]);

  const evidenceCount = new Map<string, number>();
  for (const d of evidenceSnap.docs) {
    const id = (d.data() as { teaching_record_id: string }).teaching_record_id;
    evidenceCount.set(id, (evidenceCount.get(id) ?? 0) + 1);
  }

  const records = recordsSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as RecordDoc) }))
    .sort((a, b) => b.week_no - a.week_no || b.taught_at.localeCompare(a.taught_at));

  const base = `/courses/${curriculumId}/${code}`;

  return (
    <PageShell width="md">
      <div className="flex items-center gap-3">
        <PageTitle>บันทึกการสอนทั้งหมด</PageTitle>
        <CurriculumTag id={curriculumId} />
      </div>
      <p className="mt-1 text-body-sm text-text-secondary">
        {code} — {course.name} · {records.length} รายการ
      </p>

      <div className="mt-4">
        <a href={`${base}/teaching-records/new`}>
          <Button type="button" variant="primary">
            + บันทึกการสอนใหม่
          </Button>
        </a>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        {records.length === 0 ? (
          <EmptyState>ยังไม่มีบันทึกการสอน</EmptyState>
        ) : (
          records.map((r) => (
            <Card key={r.id} className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-body font-medium text-text-primary">
                    สัปดาห์ที่ {r.week_no} · {r.topic}
                  </p>
                  <p className="text-caption text-text-secondary">
                    สอนวันที่ {r.taught_at} · ภาคเรียน {r.semester}/{r.academic_year} · ไฟล์แนบ {evidenceCount.get(r.id) ?? 0} ไฟล์
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-body-sm">
                <TextLink href={`${base}/teaching-records/${r.id}/review`}>ดู/ยืนยันผล AI</TextLink>
                <TextLink href={`${base}/teaching-records/${r.id}/edit`}>แก้ไข</TextLink>
                <form action={deleteTeachingRecord}>
                  <input type="hidden" name="curriculum_id" value={curriculumId} />
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="record_id" value={r.id} />
                  <Button type="submit" variant="danger" className="px-3 py-1">
                    ลบ
                  </Button>
                </form>
              </div>
            </Card>
          ))
        )}
      </div>

      <div className="mt-8">
        <TextLink href="/courses">&larr; กลับ</TextLink>
      </div>
    </PageShell>
  );
}
