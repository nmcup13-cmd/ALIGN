"use server";

import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { put, del, get } from "@vercel/blob";
import { TOTAL_WEEKS, EXAM_WEEKS, isExamWeek } from "@/lib/weeks";
import { extractSyllabusText, extractWeeksFromDocxTable } from "@/lib/syllabus-extract";
import { extractSyllabusWeeks } from "@/lib/ai/openrouter";
import { adminDb } from "@/lib/firebase/admin";
import { requireApprovedUser } from "@/lib/auth/session";

// Writes curricula/{curriculumId}/courses/{code}/syllabus/main — the planned weekly topic list
// consumed by runAiMatch (teaching-records/actions.ts) as `content: { week_no, topic }[]`. This
// is the ONLY writer of that document. Scope note (AB-19 / spec.md gap #2): only the weekly
// topic text is built here — no official syllabus *file* upload, since Firebase Storage is not
// yet enabled (see docs/05-log/2026-09-06-firebase-storage-blaze-deferred-log.md).

async function requireOwnedCourse(curriculumId: string, code: string) {
  const user = await requireApprovedUser(["instructor"]);
  const curriculumRef = adminDb.collection("curricula").doc(curriculumId);
  const courseRef = curriculumRef.collection("courses").doc(code);
  const snap = await courseRef.get();
  if (!snap.exists) throw new Error("ไม่พบรายวิชานี้");
  const course = snap.data() as { instructor_id: string };
  if (course.instructor_id !== user.uid) throw new Error("ไม่มีสิทธิ์แก้ไขวิชานี้");
  return { curriculumRef, courseRef };
}

export async function updateSyllabus(formData: FormData) {
  const curriculumId = String(formData.get("curriculum_id") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const { courseRef } = await requireOwnedCourse(curriculumId, code);

  const content: { week_no: number; topic: string }[] = [];
  for (let week = 1; week <= TOTAL_WEEKS; week++) {
    if (isExamWeek(week)) continue; // exam weeks carry no planned topic
    const topic = String(formData.get(`topic_${week}`) ?? "").trim();
    if (topic) content.push({ week_no: week, topic });
  }

  // merge:true so saving the weekly topics never wipes the official syllabus file fields below.
  // Saving also discards any AI draft (the instructor has now reviewed and confirmed the topics).
  await courseRef.collection("syllabus").doc("main").set(
    {
      content,
      updated_at: FieldValue.serverTimestamp(),
      draft_content: FieldValue.delete(),
      draft_error: FieldValue.delete(),
    },
    { merge: true },
  );

  revalidatePath(`/courses/${curriculumId}/${code}/syllabus`);
}

// AI-assisted prefill: reads the uploaded official syllabus file, extracts the weekly plan and
// stores it as `draft_content` (NOT `content`). The page shows the draft in the form; nothing
// reaches `content` — which runAiMatch reads — until the instructor reviews and saves.
export async function extractSyllabusDraft(formData: FormData) {
  const curriculumId = String(formData.get("curriculum_id") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const { courseRef } = await requireOwnedCourse(curriculumId, code);
  const syllabusRef = courseRef.collection("syllabus").doc("main");

  const snap = await syllabusRef.get();
  const data = snap.exists ? (snap.data() as { file_name?: string; file_blob_pathname?: string }) : {};
  if (!data.file_blob_pathname || !data.file_name) throw new Error("ยังไม่มีไฟล์ syllabus ให้ดึงข้อมูล");

  const fail = async (msg: string) => {
    await syllabusRef.set({ draft_error: msg, draft_content: FieldValue.delete() }, { merge: true });
    revalidatePath(`/courses/${curriculumId}/${code}/syllabus`);
  };

  const blob = await get(data.file_blob_pathname, { access: "private" });
  if (blob?.statusCode !== 200) return fail("อ่านไฟล์ไม่สำเร็จ");

  try {
    const buffer = Buffer.from(await new Response(blob.stream).arrayBuffer());
    const examWeeks = Object.keys(EXAM_WEEKS).map(Number);

    // .docx of the faculty form: read the plan table directly (exact, no AI). Otherwise (PDF, or a
    // .docx without that table) fall back to AI extraction from the file text.
    let weeks =
      data.file_name.toLowerCase().endsWith(".docx")
        ? await extractWeeksFromDocxTable(buffer, TOTAL_WEEKS, examWeeks)
        : null;

    if (!weeks) {
      const text = await extractSyllabusText(buffer, data.file_name);
      if (text.trim().length < 50) return fail("ไม่พบข้อความในไฟล์ (อาจเป็นไฟล์สแกนเป็นรูปภาพ) กรุณากรอกเอง");
      weeks = await extractSyllabusWeeks(text, examWeeks, TOTAL_WEEKS);
    }
    if (weeks.length === 0) return fail("ไม่พบตารางแผนการสอนในไฟล์ กรุณากรอกเอง");

    await syllabusRef.set(
      { draft_content: weeks, draft_error: FieldValue.delete(), draft_at: FieldValue.serverTimestamp() },
      { merge: true },
    );
  } catch (err) {
    return fail(err instanceof Error ? err.message : "ดึงข้อมูลจากไฟล์ไม่สำเร็จ");
  }
  revalidatePath(`/courses/${curriculumId}/${code}/syllabus`);
}

// Official syllabus file (AB-19, BACKLOG #2). Stored in Vercel Blob (private) — same pattern as
// evidence files — and referenced from syllabus/main as file_name/blob_pathname/content_type.
// One file per course: uploading again replaces the previous file.
const MAX_SYLLABUS_FILE_BYTES = 4 * 1024 * 1024; // matches next.config serverActions.bodySizeLimit
const ALLOWED_SYLLABUS_EXT = [".pdf", ".doc", ".docx"];

export async function uploadSyllabusFile(formData: FormData) {
  const curriculumId = String(formData.get("curriculum_id") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const { courseRef } = await requireOwnedCourse(curriculumId, code);

  const file = formData.get("syllabus_file");
  if (!(file instanceof File) || file.size === 0) throw new Error("กรุณาเลือกไฟล์ syllabus");
  if (file.size > MAX_SYLLABUS_FILE_BYTES) throw new Error(`ไฟล์ ${file.name} มีขนาดเกิน 4MB`);
  const lower = file.name.toLowerCase();
  if (!ALLOWED_SYLLABUS_EXT.some((ext) => lower.endsWith(ext))) {
    throw new Error("รองรับเฉพาะไฟล์ PDF, DOC, DOCX");
  }

  const syllabusRef = courseRef.collection("syllabus").doc("main");
  const prev = await syllabusRef.get();
  const prevPath = prev.exists ? (prev.data() as { file_blob_pathname?: string }).file_blob_pathname : undefined;

  const pathname = `syllabus/${curriculumId}/${code}/${Date.now()}-${file.name}`;
  const blob = await put(pathname, file, { access: "private" });

  await syllabusRef.set(
    {
      file_name: file.name,
      file_blob_pathname: blob.pathname,
      file_content_type: blob.contentType ?? file.type ?? null,
      file_uploaded_at: FieldValue.serverTimestamp(),
      file_uploaded_by: (await requireApprovedUser(["instructor"])).uid,
      draft_content: FieldValue.delete(), // a draft from the previous file no longer applies
      draft_error: FieldValue.delete(),
    },
    { merge: true },
  );

  // Best-effort cleanup of the replaced file; a failure here must not fail the upload.
  if (prevPath) {
    try {
      await del(prevPath);
    } catch {}
  }

  revalidatePath(`/courses/${curriculumId}/${code}/syllabus`);
}
