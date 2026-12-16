"use server";

import { revalidatePath } from "next/cache";
import { FieldPath, FieldValue } from "firebase-admin/firestore";
import { put, del, get } from "@vercel/blob";
import { TOTAL_WEEKS, EXAM_WEEKS, isExamWeek } from "@/lib/weeks";
import {
  extractSyllabusText,
  extractWeeksFromDocxTable,
  extractClosFromDocxTable,
  type SyllabusClo,
} from "@/lib/syllabus-extract";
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

// CLO import from the syllabus file (.docx faculty form): step 1 reads the "CLO and alignment
// with PLOs" table into a preview draft (`clo_draft`); step 2 (importCloDraft) only runs when the
// instructor confirms the preview. CLO codes are kept as written in the file (CLO1, CLO2, …)
// because the weekly plan refers to them.
export async function extractCloDraft(formData: FormData) {
  const curriculumId = String(formData.get("curriculum_id") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const { courseRef } = await requireOwnedCourse(curriculumId, code);
  const syllabusRef = courseRef.collection("syllabus").doc("main");

  const snap = await syllabusRef.get();
  const data = snap.exists ? (snap.data() as { file_name?: string; file_blob_pathname?: string }) : {};
  if (!data.file_blob_pathname || !data.file_name) throw new Error("ยังไม่มีไฟล์ syllabus ให้ดึงข้อมูล");

  const fail = async (msg: string) => {
    await syllabusRef.set({ clo_draft_error: msg, clo_draft: FieldValue.delete() }, { merge: true });
    revalidatePath(`/courses/${curriculumId}/${code}/syllabus`);
  };

  if (!data.file_name.toLowerCase().endsWith(".docx")) return fail("ดึง CLO อัตโนมัติได้เฉพาะไฟล์ .docx");
  const blob = await get(data.file_blob_pathname, { access: "private" });
  if (blob?.statusCode !== 200) return fail("อ่านไฟล์ไม่สำเร็จ");

  try {
    const buffer = Buffer.from(await new Response(blob.stream).arrayBuffer());
    const clos = await extractClosFromDocxTable(buffer);
    if (!clos) return fail("ไม่พบตาราง CLO และความสอดคล้องกับ PLO ในไฟล์ กรุณาเพิ่ม CLO เอง");
    await syllabusRef.set(
      { clo_draft: clos, clo_draft_error: FieldValue.delete(), clo_import_report: FieldValue.delete() },
      { merge: true },
    );
  } catch (err) {
    return fail(err instanceof Error ? err.message : "ดึง CLO จากไฟล์ไม่สำเร็จ");
  }
  revalidatePath(`/courses/${curriculumId}/${code}/syllabus`);
}

export async function importCloDraft(formData: FormData) {
  const curriculumId = String(formData.get("curriculum_id") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const { curriculumRef, courseRef } = await requireOwnedCourse(curriculumId, code);
  const user = await requireApprovedUser(["instructor"]);
  const syllabusRef = courseRef.collection("syllabus").doc("main");

  const snap = await syllabusRef.get();
  const draft = snap.exists ? ((snap.data() as { clo_draft?: SyllabusClo[] }).clo_draft ?? []) : [];
  if (draft.length === 0) throw new Error("ไม่มีร่าง CLO ให้นำเข้า");

  const ploSnap = await curriculumRef.collection("plos").where("is_deleted", "==", false).get();
  const existingPlos = new Set(ploSnap.docs.map((d) => d.id));
  const closSnap = await courseRef.collection("clos").get(); // include soft-deleted: codes are never reused
  const takenCodes = new Set(closSnap.docs.map((d) => d.id));

  const created: string[] = [];
  const skippedExisting: string[] = [];
  const missingPlos = new Set<string>();
  let mappingCount = 0;

  for (const clo of draft) {
    if (takenCodes.has(clo.code)) {
      skippedExisting.push(clo.code);
      continue;
    }
    await courseRef.collection("clos").doc(clo.code).create({
      clo_id: clo.code,
      course_id: code,
      curriculum_id: curriculumId,
      code: clo.code,
      description: clo.description,
      is_deleted: false,
      deleted_at: null,
    });
    created.push(clo.code);

    for (const plo of clo.plo_codes) {
      if (!existingPlos.has(plo)) {
        missingPlos.add(plo);
        continue;
      }
      const mappingId = `${code}_${clo.code}_${plo}`;
      await curriculumRef.collection("clo_plo_mappings").doc(mappingId).set({
        mapping_id: mappingId,
        clo_id: clo.code,
        plo_id: plo,
        confirmed_by: user.uid,
        created_at: FieldValue.serverTimestamp(),
      });
      mappingCount++;
    }
  }

  // clo_plo_ready = at least one mapping points at a non-deleted CLO of this course (same rule as
  // computeCloPloReady in ../actions.ts; mapping doc ids start with "{course}_").
  const liveClos = await courseRef.collection("clos").where("is_deleted", "==", false).get();
  const liveCodes = new Set(liveClos.docs.map((d) => d.id));
  const prefix = `${code}_`;
  const mappings = await curriculumRef
    .collection("clo_plo_mappings")
    .orderBy(FieldPath.documentId())
    .startAt(prefix)
    .endAt(prefix + "\uf8ff")
    .get();
  const ready = mappings.docs.some((d) => liveCodes.has((d.data() as { clo_id: string }).clo_id));
  await courseRef.update({ clo_plo_ready: ready });

  await syllabusRef.set(
    {
      clo_draft: FieldValue.delete(),
      clo_import_report: {
        created,
        skipped_existing: skippedExisting,
        missing_plos: [...missingPlos],
        mapping_count: mappingCount,
      },
    },
    { merge: true },
  );
  revalidatePath(`/courses/${curriculumId}/${code}/syllabus`);
  revalidatePath(`/courses/${curriculumId}/${code}`);
}

export async function discardCloDraft(formData: FormData) {
  const curriculumId = String(formData.get("curriculum_id") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const { courseRef } = await requireOwnedCourse(curriculumId, code);
  await courseRef
    .collection("syllabus")
    .doc("main")
    .set({ clo_draft: FieldValue.delete(), clo_draft_error: FieldValue.delete() }, { merge: true });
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
      draft_content: FieldValue.delete(), // drafts from the previous file no longer apply
      draft_error: FieldValue.delete(),
      clo_draft: FieldValue.delete(),
      clo_draft_error: FieldValue.delete(),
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
