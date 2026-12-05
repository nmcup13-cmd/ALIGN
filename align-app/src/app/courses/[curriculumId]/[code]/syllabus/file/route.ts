import { get } from "@vercel/blob";
import { adminDb } from "@/lib/firebase/admin";
import { getCurrentUser } from "@/lib/auth/session";

// GET /courses/{curriculumId}/{code}/syllabus/file — download the official syllabus file.
// Allowed: the owning instructor, or a program_admin whose scope includes the curriculum.

export async function GET(_req: Request, { params }: { params: Promise<{ curriculumId: string; code: string }> }) {
  const { curriculumId, code } = await params;

  const user = await getCurrentUser();
  if (!user || user.account_status !== "approved") return new Response("Unauthorized", { status: 401 });

  const courseRef = adminDb.collection("curricula").doc(curriculumId).collection("courses").doc(code);
  const courseSnap = await courseRef.get();
  if (!courseSnap.exists) return new Response("Not found", { status: 404 });
  const course = courseSnap.data() as { instructor_id: string };

  const isOwner = user.effectiveRole === "instructor" && user.uid === course.instructor_id;
  const isScopedAdmin =
    user.effectiveRole === "program_admin" && (user.program_admin_curriculum_scope ?? []).includes(curriculumId);
  if (!isOwner && !isScopedAdmin) return new Response("Forbidden", { status: 403 });

  const syl = await courseRef.collection("syllabus").doc("main").get();
  const data = syl.exists
    ? (syl.data() as { file_name?: string; file_blob_pathname?: string; file_content_type?: string | null })
    : null;
  if (!data?.file_blob_pathname || !data.file_name) return new Response("Not found", { status: 404 });

  const result = await get(data.file_blob_pathname, { access: "private" });
  if (result?.statusCode !== 200) return new Response("Not found", { status: 404 });

  return new Response(result.stream, {
    headers: {
      "Content-Type": result.blob.contentType || data.file_content_type || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(data.file_name)}"`,
    },
  });
}
