import { redirect } from "next/navigation";
import Link from "next/link";
import { adminDb } from "@/lib/firebase/admin";
import { getCurrentUser } from "@/lib/auth/session";
import { computeCourseCoverage } from "@/lib/course-coverage";
import { COVERAGE_TARGET, computeProgramCoverage, computeTermTrend } from "@/lib/program-coverage";
import { computeCourseProgress } from "@/lib/course-progress";
import { TEACHING_WEEKS, WEEKS, isExamWeek } from "@/lib/weeks";
import { Button, Card, CurriculumTag, EmptyState, InfoNote, PageShell, PageTitle, TextLink } from "@/components/ui";
import { generateProgramOverview } from "./actions";

// AB-11 (instructor) + AB-14 (program_admin) — both compute live on every page load
// (align-tech-stack.md บรรทัด 233 นิยาม "real-time" = คำนวณสดตอนโหลด ไม่ใช่ batch — ไม่ใช่ live-push).
export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ curriculum?: string; semester?: string; academicYear?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.account_status !== "approved") redirect("/account-status");

  if (user.effectiveRole === "program_admin") {
    return <ProgramAdminDashboard scope={user.program_admin_curriculum_scope ?? []} searchParams={await searchParams} />;
  }
  if (user.effectiveRole !== "instructor") redirect("/courses");
  return <InstructorDashboard uid={user.uid} />;
}

async function InstructorDashboard({ uid }: { uid: string }) {
  const coursesSnap = await adminDb.collectionGroup("courses").get();
  const myCourses = coursesSnap.docs
    .map((doc) => ({
      id: doc.id,
      ...(doc.data() as { code: string; name: string; curriculum_id: string; instructor_id: string; clo_plo_ready?: boolean }),
    }))
    .filter((c) => c.instructor_id === uid)
    .map((c) => ({ ...c, curriculumId: c.curriculum_id }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const [coverageByCourse, progressByCourse] = await Promise.all([
    Promise.all(myCourses.map((c) => computeCourseCoverage(c.curriculumId, c.id))),
    Promise.all(myCourses.map((c) => computeCourseProgress(c.curriculumId, c.id))),
  ]);

  const totalClo = coverageByCourse.reduce((sum, c) => sum + c.totalCloCount, 0);
  const totalMatched = coverageByCourse.reduce((sum, c) => sum + c.matchedCloCount, 0);
  const overallPercent = totalClo > 0 ? (totalMatched / totalClo) * 100 : null;
  const totalPending = progressByCourse.reduce((s, p) => s + p.pendingMatchCount, 0);
  const totalGapClo = totalClo - totalMatched;
  const recordedWeeks = progressByCourse.reduce((s, p) => s + p.recordedWeeks, 0);
  const allTeachingWeeks = TEACHING_WEEKS.length * myCourses.length;

  // "ต้องทำต่อ" — concrete next actions, most urgent first.
  const todos: { text: string; href: string; cta: string }[] = [];
  myCourses.forEach((c, i) => {
    const base = `/courses/${c.curriculumId}/${c.id}`;
    const cov = coverageByCourse[i];
    const prog = progressByCourse[i];
    if (cov.totalCloCount === 0 || !c.clo_plo_ready) {
      todos.push({ text: `${c.id} ${c.name}: ยังไม่ได้ใส่/ผูก CLO–PLO`, href: base, cta: "วิเคราะห์ความสอดคล้อง CLO และ PLO" });
      return;
    }
    if (prog.pendingRecordIds.length > 0) {
      todos.push({
        text: `${c.id}: มีผล AI รอยืนยัน ${prog.pendingMatchCount} รายการ`,
        href: `${base}/teaching-records/${prog.pendingRecordIds[0]}/review`,
        cta: "ตรวจและยืนยัน",
      });
    }
    if (prog.recordedWeeks === 0) {
      todos.push({ text: `${c.id}: ยังไม่มีบันทึกการสอน`, href: `${base}/teaching-records/new`, cta: "บันทึกการสอน" });
    } else if (cov.totalCloCount - cov.matchedCloCount > 0 && prog.pendingMatchCount === 0) {
      todos.push({
        text: `${c.id}: ${cov.totalCloCount - cov.matchedCloCount} CLO ยังไม่มีหลักฐานยืนยัน`,
        href: `${base}/teaching-records/new`,
        cta: "บันทึกการสอนเพิ่ม",
      });
    }
  });

  const weekClass: Record<string, string> = {
    confirmed: "bg-primary-green border-primary-green",
    pending: "border-dashed border-yellow-600 bg-yellow-100",
    empty: "border-border-default bg-bg-surface",
  };

  return (
    <PageShell width="lg">
      <PageTitle>หน้าแรก</PageTitle>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Card className="flex flex-col gap-1">
          <span className="text-caption text-text-secondary">% ความสอดคล้องรวม</span>
          <span className="font-mono text-h1 font-semibold text-primary-green">
            {overallPercent === null ? "—" : `${Math.round(overallPercent)}%`}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="text-caption text-text-secondary">CLO ยืนยันแล้ว</span>
          <span className="font-mono text-h2 font-semibold text-text-primary">
            {totalMatched}/{totalClo}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="text-caption text-text-secondary">ผล AI รอยืนยัน</span>
          <span className="font-mono text-h2 font-semibold text-yellow-700">{totalPending}</span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="text-caption text-text-secondary">CLO ยังไม่มีหลักฐาน</span>
          <span className="font-mono text-h2 font-semibold text-status-gap">{totalGapClo}</span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="text-caption text-text-secondary">สัปดาห์ที่บันทึกแล้ว</span>
          <span className="font-mono text-h2 font-semibold text-text-primary">
            {recordedWeeks}/{allTeachingWeeks}
          </span>
        </Card>
      </div>

      <div className="mt-6 flex flex-col gap-2">
        <h2 className="text-h2 font-medium text-text-primary">ต้องทำต่อ</h2>
        {todos.length === 0 ? (
          <InfoNote>{myCourses.length === 0 ? "เพิ่มรายวิชาที่สอนก่อน" : "ไม่มีงานค้าง — ทุกอย่างเรียบร้อย"}</InfoNote>
        ) : (
          <ul className="flex flex-col gap-2">
            {todos.map((t, i) => (
              <li key={i}>
                <Card className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-body-sm text-text-primary">{t.text}</span>
                  <Link href={t.href}>
                    <Button variant="secondary" className="px-3 py-1">
                      {t.cta}
                    </Button>
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <h2 className="text-h2 font-medium text-text-primary">รายวิชาที่สอน</h2>
        {myCourses.length === 0 ? (
          <EmptyState>ยังไม่มีวิชาที่สอน — ไปที่ &quot;รายวิชาของฉัน&quot; เพื่อเพิ่มวิชาก่อน</EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {myCourses.map((c, i) => {
              const coverage = coverageByCourse[i];
              return (
                <li key={`${c.curriculumId}-${c.id}`}>
                  <Link href={`/courses/${c.curriculumId}/${c.id}`}>
                    <Card className="flex items-center justify-between gap-4 hover:border-border-strong">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <CurriculumTag id={c.curriculumId} />
                          <span className="font-mono text-body-sm text-text-secondary">{c.id}</span>
                          <span className="text-body font-medium text-text-primary">{c.name}</span>
                        </div>
                        <span className="text-caption text-text-secondary">
                          {coverage.matchedCloCount}/{coverage.totalCloCount} CLO มีหลักฐานยืนยันแล้ว
                        </span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {coverage.perClo.map((clo) => (
                            <span
                              key={clo.code}
                              className={`rounded-sm border px-1.5 py-0.5 font-mono text-caption ${
                                clo.isMatched ? "border-primary-green bg-primary-green text-white" : "border-status-gap text-status-gap"
                              }`}
                            >
                              {clo.code}
                            </span>
                          ))}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-0.5" title="สัปดาห์ 1–17 (9, 17 = สอบ)">
                          {WEEKS.map((w) => {
                            const exam = isExamWeek(w);
                            const st = progressByCourse[i].weekStatus[w];
                            return (
                              <span
                                key={w}
                                className={`flex h-5 w-5 items-center justify-center rounded-sm border text-[10px] ${
                                  exam ? "border-border-default bg-border-default text-text-secondary" : weekClass[st]
                                } ${st === "confirmed" ? "text-white" : "text-text-secondary"}`}
                              >
                                {w}
                              </span>
                            );
                          })}
                        </div>
                        <span className="text-caption text-text-disabled">
                          เขียว = ยืนยันแล้ว · เหลืองเส้นประ = รอยืนยัน · ว่าง = ยังไม่บันทึก · เทา = สัปดาห์สอบ
                        </span>
                      </div>
                      <span className="font-mono text-h2 font-semibold text-primary-green">
                        {coverage.coveragePercent === null ? "—" : `${Math.round(coverage.coveragePercent)}%`}
                      </span>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-8">
        <TextLink href="/account-status">&larr; กลับ</TextLink>
      </div>
    </PageShell>
  );
}

async function ProgramAdminDashboard({
  scope,
  searchParams,
}: {
  scope: string[];
  searchParams: { curriculum?: string; semester?: string; academicYear?: string };
}) {
  // Hide tabs for curricula outside program_admin_curriculum_scope entirely — never render a
  // disabled tab for them (align-program-admin-screens.md หน้าจอ 3: "ไม่ใช่แสดงแท็บแล้ว disable
  // เพราะจะ leak การมีอยู่ของข้อมูล").
  if (scope.length === 0) {
    return (
      <PageShell width="lg">
        <PageTitle>แดชบอร์ดภาพรวมหลักสูตร</PageTitle>
        <div className="mt-6">
          <InfoNote>บัญชีนี้ยังไม่ได้รับมอบหมายหลักสูตรใดเลย</InfoNote>
        </div>
      </PageShell>
    );
  }

  const activeCurriculum = scope.includes(searchParams.curriculum ?? "") ? searchParams.curriculum! : scope[0];
  const semester = searchParams.semester;
  const academicYear = searchParams.academicYear ? Number(searchParams.academicYear) : undefined;
  const termLabel = semester || academicYear ? `ภาคเรียนที่ ${semester ?? "ทั้งหมด"} ปีการศึกษา ${academicYear ?? "ทั้งหมด"}` : "ทั้งหมดทุกภาค/ปี";

  const program = await computeProgramCoverage(activeCurriculum, { semester, academicYear });

  const sortedCourses = [...program.courses].sort(
    (a, b) => (a.coverage.coveragePercent ?? -1) - (b.coverage.coveragePercent ?? -1),
  );
  const coursesWithData = program.courses.filter((c) => c.coverage.matchedCloCount > 0).length;
  const notStarted = program.courses.filter((c) => c.coverage.totalTeachingRecordCount === 0).length;
  const lowPlos = program.plos.filter((p) => p.percent === null || p.percent < COVERAGE_TARGET).length;
  const trend = await computeTermTrend(activeCurriculum);
  const pendingAccounts = (await adminDb.collection("users").where("account_status", "==", "pending").get()).size;

  const curriculumRef = adminDb.collection("curricula").doc(activeCurriculum);
  const latestOverviewSnap = await curriculumRef.collection("program_overview_logs").orderBy("created_at", "desc").limit(1).get();
  const latestOverview = latestOverviewSnap.docs[0]?.data() as
    | { summary: string; recommendations: string[]; semester: string | null; academic_year: number | null }
    | undefined;

  function tabHref(curriculumId: string) {
    const params = new URLSearchParams();
    params.set("curriculum", curriculumId);
    if (semester) params.set("semester", semester);
    if (academicYear) params.set("academicYear", String(academicYear));
    return `/dashboard?${params.toString()}`;
  }

  return (
    <PageShell width="lg">
      <PageTitle>แดชบอร์ดภาพรวมหลักสูตร</PageTitle>

      <div className="mt-4 flex gap-2 border-b border-border-default">
        {scope.map((c) => (
          <Link
            key={c}
            href={tabHref(c)}
            className={`px-4 py-2 text-body-sm ${c === activeCurriculum ? "border-b-2 border-primary-green font-medium text-text-primary" : "text-text-secondary"}`}
          >
            หลักสูตร {c}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <form className="flex items-center gap-2">
          <input type="hidden" name="curriculum" value={activeCurriculum} />
          <select name="semester" defaultValue={semester ?? ""} className="rounded-sm border border-border-default bg-bg-surface px-2 py-1 text-body-sm">
            <option value="">ทุกภาคเรียน</option>
            <option value="1">ภาคเรียนที่ 1</option>
            <option value="2">ภาคเรียนที่ 2</option>
            <option value="summer">ภาคฤดูร้อน</option>
          </select>
          <input
            type="number"
            name="academicYear"
            defaultValue={academicYear ?? ""}
            placeholder="ปีการศึกษา (ทั้งหมด)"
            className="w-40 rounded-sm border border-border-default bg-bg-surface px-2 py-1 text-body-sm"
          />
          <Button type="submit" variant="secondary" className="px-3 py-1">
            กรอง
          </Button>
        </form>
        <a href={`/dashboard/export-program-word?curriculumId=${activeCurriculum}${semester ? `&semester=${semester}` : ""}${academicYear ? `&academicYear=${academicYear}` : ""}`}>
          <Button type="button" variant="secondary" className="px-3 py-1">
            ดาวน์โหลดเอกสาร AUN-QA
          </Button>
        </a>
        <Link href={`/curricula/${activeCurriculum}/plos`}>
          <Button type="button" variant="secondary" className="px-3 py-1">
            จัดการ PLO
          </Button>
        </Link>
      </div>

      <Card className="mt-4 flex flex-col gap-2">
        <h2 className="text-h3 font-medium text-text-primary">% ความสอดคล้องรวมของหลักสูตร ({termLabel})</h2>
        <p className="text-body-sm">
          <span className="font-mono text-h1 font-semibold text-primary-green">
            {program.overallCoveragePercent === null ? "—" : `${Math.round(program.overallCoveragePercent)}%`}
          </span>
        </p>
      </Card>

      <Card className="mt-4 flex flex-col gap-2">
        <h2 className="text-h3 font-medium text-text-primary">แนวโน้มความสอดคล้องรายภาคเรียน (เป้า {COVERAGE_TARGET}%)</h2>
        {trend.length === 0 ? (
          <InfoNote>ยังไม่มีบันทึกการสอนที่ระบุภาคเรียน/ปีการศึกษา</InfoNote>
        ) : (
          <div className="flex items-end gap-3 pt-2" style={{ height: 180 }}>
            {trend.map((t) => {
              const pct = Math.round(t.percent ?? 0);
              return (
                <div key={t.label} className="relative flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="font-mono text-caption text-text-secondary">{t.percent === null ? "—" : `${pct}%`}</span>
                  <div className="w-full max-w-12 rounded-sm bg-primary-green" style={{ height: `${Math.max(pct, 2) * 0.8}%` }} />
                  <span className="text-caption text-text-secondary">{t.label}</span>
                </div>
              );
            })}
          </div>
        )}
        <p className="text-caption text-text-disabled">
          แต่ละแท่งคือ % CLO ที่มีหลักฐานยืนยันแล้วของภาคเรียนนั้น · เป้าหมาย {COVERAGE_TARGET}% = ทุก CLO มีหลักฐาน
        </p>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card className="flex flex-col gap-1">
          <span className="text-caption text-text-secondary">วิชาที่มีข้อมูลยืนยันแล้ว</span>
          <span className="font-mono text-h2 font-semibold text-text-primary">
            {coursesWithData}/{program.courses.length}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="text-caption text-text-secondary">วิชาที่ยังไม่เริ่มบันทึก</span>
          <span className="font-mono text-h2 font-semibold text-status-gap">{notStarted}</span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="text-caption text-text-secondary">PLO ที่ยังไม่ถึงเป้า {COVERAGE_TARGET}%</span>
          <span className="font-mono text-h2 font-semibold text-status-gap">{lowPlos}</span>
        </Card>
        <Link href="/admin/accounts">
          <Card className="flex flex-col gap-1 hover:border-border-strong">
            <span className="text-caption text-text-secondary">บัญชีรออนุมัติ</span>
            <span className="font-mono text-h2 font-semibold text-yellow-700">{pendingAccounts}</span>
          </Card>
        </Link>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        <h2 className="text-h2 font-medium text-text-primary">รายวิชา (เรียงจาก % ต่ำสุด)</h2>
        {program.courses.length === 0 ? (
          <EmptyState>หลักสูตรนี้ยังไม่มีวิชา</EmptyState>
        ) : (
          <ul className="flex flex-col gap-2">
            {sortedCourses.map((c) => {
              const missing = c.coverage.perClo.filter((clo) => !clo.isMatched).length;
              return (
                <li key={c.courseId}>
                  <Link href={`/courses/${activeCurriculum}/${c.courseId}`}>
                    <Card className="flex items-center justify-between gap-4 hover:border-border-strong">
                      <div className="flex flex-col gap-0.5">
                        <span>
                          <span className="font-mono text-body-sm text-text-secondary">{c.courseId}</span>{" "}
                          <span className="text-body font-medium text-text-primary">{c.courseName}</span>
                        </span>
                        <span className="text-caption text-text-secondary">
                          {missing > 0 ? `CLO ที่ยังขาดหลักฐาน: ${missing}` : "ครบทุก CLO แล้ว"}
                        </span>
                      </div>
                      <span className="font-mono text-h3 font-semibold text-primary-green">
                        {c.coverage.coveragePercent === null ? "—" : `${Math.round(c.coverage.coveragePercent)}%`}
                      </span>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-2">
        <h2 className="text-h2 font-medium text-text-primary">ระดับ PLO</h2>
        {program.plos.length === 0 ? (
          <InfoNote>หลักสูตรนี้ยังไม่มี PLO</InfoNote>
        ) : (
          <Card className="flex flex-col gap-1">
            {program.plos.map((p) => (
              <div key={p.code} className="flex items-center justify-between gap-3 text-body-sm">
                <span>
                  <span className="font-mono">{p.code}</span> <span className="text-text-secondary">{p.description}</span>
                </span>
                <span className={p.percent !== null && p.percent >= COVERAGE_TARGET ? "text-status-confirmed" : "text-status-gap"}>
                  {p.percent === null ? "ไม่มี CLO ผูกไว้" : `${Math.round(p.percent)}% / ${COVERAGE_TARGET}%`}
                </span>
              </div>
            ))}
          </Card>
        )}
      </div>

      <Card className="mt-4 flex flex-col gap-2">
        <h2 className="text-h3 font-medium text-text-primary">สรุปจาก AI (สำหรับหลักฐาน AUN-QA)</h2>
        {latestOverview ? (
          <>
            <p className="text-body-sm text-text-primary">{latestOverview.summary}</p>
            <p className="mt-1 text-caption font-medium text-text-secondary">ข้อเสนอแนะเพื่อการพัฒนา (Area of Improvement)</p>
            {latestOverview.recommendations.length > 0 ? (
              <ul className="list-disc pl-5 text-body-sm text-text-secondary">
                {latestOverview.recommendations.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            ) : (
              <p className="text-body-sm text-text-secondary">ไม่พบจุดที่ควรพัฒนาจากข้อมูลที่มี</p>
            )}
          </>
        ) : (
          <InfoNote>ยังไม่เคยให้ AI สรุปภาพรวมหลักสูตรนี้</InfoNote>
        )}
        <form action={generateProgramOverview} className="mt-2">
          <input type="hidden" name="curriculum_id" value={activeCurriculum} />
          {semester && <input type="hidden" name="semester" value={semester} />}
          {academicYear && <input type="hidden" name="academic_year" value={academicYear} />}
          <Button type="submit" variant="secondary">
            {latestOverview ? "ให้ AI สรุปใหม่อีกครั้ง" : "ให้ AI สรุปภาพรวมหลักสูตร"}
          </Button>
        </form>
      </Card>

      <div className="mt-8">
        <TextLink href="/account-status">&larr; กลับ</TextLink>
      </div>
    </PageShell>
  );
}
