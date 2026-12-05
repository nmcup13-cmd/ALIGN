"use client";

import { useRef, useState } from "react";
import { Button, Card, ErrorText, Field, InfoNote, Input, Select } from "@/components/ui";
import { TEACHING_WEEKS } from "@/lib/weeks";
import { updateTeachingRecord } from "../../actions";

const MAX_EVIDENCE_FILE_BYTES = 4 * 1024 * 1024;

interface Props {
  curriculumId: string;
  code: string;
  recordId: string;
  today: string;
  initial: { week: number; taughtAt: string; topic: string; semester: string; academicYear: number };
  evidence: { id: string; fileName: string }[];
}

export function EditTeachingRecordForm({ curriculumId, code, recordId, today, initial, evidence }: Props) {
  const [week, setWeek] = useState(initial.week);
  const [taughtAt, setTaughtAt] = useState(initial.taughtAt);
  const [topic, setTopic] = useState(initial.topic);
  const [semester, setSemester] = useState(initial.semester);
  const [academicYear, setAcademicYear] = useState(initial.academicYear);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [rerunAi, setRerunAi] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function toggleRemove(id: string) {
    setRemoved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!topic.trim()) {
      setError("กรุณาระบุหัวข้อการสอน");
      return;
    }
    const files = Array.from(fileInputRef.current?.files ?? []);
    const oversized = files.find((f) => f.size > MAX_EVIDENCE_FILE_BYTES);
    if (oversized) {
      setError(`ไฟล์ ${oversized.name} มีขนาดเกิน 4MB`);
      return;
    }

    const fd = new FormData();
    fd.set("curriculum_id", curriculumId);
    fd.set("code", code);
    fd.set("record_id", recordId);
    fd.set("week_no", String(week));
    fd.set("taught_at", taughtAt);
    fd.set("topic", topic);
    fd.set("semester", semester);
    fd.set("academic_year", String(academicYear));
    if (rerunAi) fd.set("rerun_ai", "on");
    for (const id of removed) fd.append("remove_evidence", id);
    for (const f of files) fd.append("evidence_files", f);

    setSubmitting(true);
    try {
      await updateTeachingRecord(fd); // redirects to the review page on success
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex gap-4">
          <Field label="สัปดาห์ที่สอน">
            <Select value={week} onChange={(e) => setWeek(Number(e.target.value))} className="w-32">
              {TEACHING_WEEKS.map((w) => (
                <option key={w} value={w}>
                  สัปดาห์ที่ {w}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="วันที่สอนจริง">
            <Input type="date" max={today} value={taughtAt} onChange={(e) => setTaughtAt(e.target.value)} />
          </Field>
        </div>

        <div className="flex gap-4">
          <Field label="ภาคเรียน">
            <Select value={semester} onChange={(e) => setSemester(e.target.value)} className="w-40">
              <option value="1">ภาคเรียนที่ 1</option>
              <option value="2">ภาคเรียนที่ 2</option>
              <option value="summer">ภาคฤดูร้อน</option>
            </Select>
          </Field>
          <Field label="ปีการศึกษา">
            <Input type="number" value={academicYear} onChange={(e) => setAcademicYear(Number(e.target.value))} className="w-32" />
          </Field>
        </div>

        <Field label="หัวข้อการสอน">
          <Input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} required />
        </Field>

        <div className="flex flex-col gap-1.5">
          <span className="text-body-sm font-medium text-text-primary">ไฟล์หลักฐานที่แนบอยู่</span>
          {evidence.length === 0 ? (
            <p className="text-body-sm text-text-secondary">ยังไม่มีไฟล์แนบ</p>
          ) : (
            evidence.map((ev) => (
              <label key={ev.id} className="flex items-center gap-2 text-body-sm">
                <input type="checkbox" checked={removed.has(ev.id)} onChange={() => toggleRemove(ev.id)} />
                <span className={removed.has(ev.id) ? "text-text-disabled line-through" : "text-text-primary"}>
                  {ev.fileName}
                </span>
                {removed.has(ev.id) && <span className="text-caption text-status-gap">จะถูกลบเมื่อบันทึก</span>}
              </label>
            ))
          )}
          <span className="text-caption text-text-secondary">ติ๊กไฟล์ที่ต้องการลบ</span>
        </div>

        <Field label="เพิ่มไฟล์หลักฐาน (ไม่บังคับ, ไฟล์ละไม่เกิน 4MB)">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="w-full rounded-sm border border-border-default bg-bg-surface px-3 py-2 text-body-sm text-text-primary file:mr-3 file:rounded-sm file:border-0 file:bg-bg-surface-sunken file:px-3 file:py-1.5 file:text-body-sm file:font-medium file:text-text-primary"
          />
        </Field>

        <label className="flex items-center gap-2 text-body-sm">
          <input type="checkbox" checked={rerunAi} onChange={(e) => setRerunAi(e.target.checked)} />
          ให้ AI ประมวลผลใหม่หลังบันทึก
        </label>
        {rerunAi && (
          <InfoNote>ผลจับคู่ใหม่จะต้องยืนยันอีกครั้ง ผลที่เคยยืนยันไว้เดิมจะยังเก็บเป็นประวัติแต่ไม่ถูกใช้แทนผลใหม่</InfoNote>
        )}

        {error && <ErrorText>{error}</ErrorText>}

        <Button type="submit" variant="primary" className="self-start" disabled={submitting}>
          {submitting ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
        </Button>
      </form>
    </Card>
  );
}
