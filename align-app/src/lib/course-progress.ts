import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { TEACHING_WEEKS, isExamWeek } from "@/lib/weeks";

// Per-course progress used by the instructor dashboard: which weeks have records, and whether
// each week's AI matches are all confirmed or still waiting for the instructor.
export type WeekStatus = "confirmed" | "pending" | "empty";

export interface CourseProgress {
  weekStatus: Record<number, WeekStatus>; // teaching weeks only (exam weeks are never recorded)
  recordedWeeks: number;
  confirmedWeeks: number;
  pendingMatchCount: number; // draft/edited ai_match_results (not yet counted in coverage)
  pendingRecordIds: string[];
}

export async function computeCourseProgress(curriculumId: string, code: string): Promise<CourseProgress> {
  const [recordsSnap, matchesSnap] = await Promise.all([
    adminDb
      .collection("teaching_records")
      .where("course_id", "==", code)
      .where("curriculum_id", "==", curriculumId)
      .where("is_deleted", "==", false)
      .get(),
    adminDb.collection("ai_match_results").where("course_id", "==", code).get(),
  ]);

  const weekOfRecord = new Map<string, number>();
  for (const d of recordsSnap.docs) weekOfRecord.set(d.id, (d.data() as { week_no: number }).week_no);

  const pendingByRecord = new Map<string, number>();
  for (const d of matchesSnap.docs) {
    const { teaching_record_id, state } = d.data() as { teaching_record_id: string; state: string };
    if (!weekOfRecord.has(teaching_record_id)) continue;
    if (state === "draft" || state === "edited") {
      pendingByRecord.set(teaching_record_id, (pendingByRecord.get(teaching_record_id) ?? 0) + 1);
    }
  }

  const weekStatus: Record<number, WeekStatus> = {};
  for (const w of TEACHING_WEEKS) weekStatus[w] = "empty";
  for (const [id, week] of weekOfRecord) {
    if (isExamWeek(week) || !(week in weekStatus)) continue;
    if (pendingByRecord.has(id)) weekStatus[week] = "pending";
    else if (weekStatus[week] !== "pending") weekStatus[week] = "confirmed";
  }

  const values = Object.values(weekStatus);
  return {
    weekStatus,
    recordedWeeks: values.filter((s) => s !== "empty").length,
    confirmedWeeks: values.filter((s) => s === "confirmed").length,
    pendingMatchCount: [...pendingByRecord.values()].reduce((a, b) => a + b, 0),
    pendingRecordIds: [...pendingByRecord.keys()],
  };
}
