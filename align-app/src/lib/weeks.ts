// Semester calendar per the faculty's Course Specification and Syllabus form (new form, 2568):
// 17 weeks, of which week 9 = midterm exam and week 17 = final exam. Exam weeks have no
// teaching content, so they are shown but never accepted as a teaching-record week.
export const TOTAL_WEEKS = 17;
export const WEEKS = Array.from({ length: TOTAL_WEEKS }, (_, i) => i + 1);
export const EXAM_WEEKS: Record<number, string> = { 9: "สอบกลางภาค", 17: "สอบปลายภาค" };
export const TEACHING_WEEKS = WEEKS.filter((w) => !(w in EXAM_WEEKS));
export const isExamWeek = (w: number) => w in EXAM_WEEKS;
