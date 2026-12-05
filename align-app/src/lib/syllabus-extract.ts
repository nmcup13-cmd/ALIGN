import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";

const stripTags = (s: string) =>
  s
    .replace(/<\/p>\s*<p[^>]*>/g, " · ")
    .replace(/<br\s*\/?>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

// Deterministic extraction for the faculty form (.docx): reads the "แผนการเรียนและเนื้อหาการสอน"
// table directly — columns are week | CLO | theory hrs | practice hrs | topic | media | instructor.
// No AI involved, so it is exact. Returns null when no such table is found (caller falls back to AI).
export async function extractWeeksFromDocxTable(
  buffer: Buffer,
  totalWeeks: number,
  examWeeks: number[],
): Promise<{ week_no: number; topic: string }[] | null> {
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const byWeek = new Map<number, string>();
  let sawPlanTable = false;

  for (const table of html.match(/<table[\s\S]*?<\/table>/g) ?? []) {
    if (!/สัปดาห์/.test(table) || !/บทที่\/หัวข้อ|หัวข้อ/.test(table)) continue;
    sawPlanTable = true;
    for (const row of table.match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
      const cells = (row.match(/<t[dh][\s\S]*?<\/t[dh]>/g) ?? []).map(stripTags);
      const m = cells[0]?.match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
      if (!m) continue; // header / sub-header / total rows
      const from = Number(m[1]);
      const to = m[2] ? Number(m[2]) : from;
      // topic = first cell after week + CLO that is not just an hours number / dash
      let topic = "";
      for (let i = 2; i < cells.length; i++) {
        if (!/^[\d\s.,-]*$/.test(cells[i]) && cells[i].length > 1) {
          topic = cells[i];
          break;
        }
      }
      if (!topic || /สอบกลางภาค|สอบปลายภาค|Examination/i.test(topic)) continue;
      for (let w = from; w <= to; w++) {
        if (w >= 1 && w <= totalWeeks && !examWeeks.includes(w) && !byWeek.has(w)) byWeek.set(w, topic.slice(0, 300));
      }
    }
  }
  if (!sawPlanTable || byWeek.size === 0) return null;
  return [...byWeek.entries()].sort((a, b) => a[0] - b[0]).map(([week_no, topic]) => ({ week_no, topic }));
}

export interface SyllabusClo {
  code: string; // "CLO1"
  description: string;
  plo_codes: string[]; // ["PLO6", "PLO9"]
}

// Deterministic extraction of the "CLO and alignment with PLOs" table (faculty form, .docx):
// columns are PLO | CLO | description | activities | assessment. A row may list several PLOs.
export async function extractClosFromDocxTable(buffer: Buffer): Promise<SyllabusClo[] | null> {
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const byCode = new Map<string, SyllabusClo>();

  for (const table of html.match(/<table[\s\S]*?<\/table>/g) ?? []) {
    if (!/Assessment|วิธีการประเมิน/.test(table) || !/PLO/.test(table)) continue;
    for (const row of table.match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
      const cells = (row.match(/<t[dh][\s\S]*?<\/t[dh]>/g) ?? []).map(stripTags);
      const m = cells[1]?.match(/^CLO\s*(\d+)$/i);
      if (!m || !cells[2]) continue;
      const code = `CLO${Number(m[1])}`;
      const plos = [...(cells[0] ?? "").matchAll(/PLO\s*(\d+)/gi)].map((x) => `PLO${Number(x[1])}`);
      const prev = byCode.get(code);
      if (prev) {
        for (const p of plos) if (!prev.plo_codes.includes(p)) prev.plo_codes.push(p);
      } else {
        byCode.set(code, { code, description: cells[2].slice(0, 500), plo_codes: [...new Set(plos)] });
      }
    }
  }
  if (byCode.size === 0) return null;
  return [...byCode.values()].sort((a, b) => Number(a.code.slice(3)) - Number(b.code.slice(3)));
}

// Plain-text extraction of an uploaded syllabus file. .docx keeps table rows/cells cleanly
// (preferred); .pdf text loses table structure and may garble Thai vowels — the AI step
// compensates, and the instructor reviews the draft either way. Legacy .doc is not supported.
export async function extractSyllabusText(buffer: Buffer, fileName: string): Promise<string> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".docx")) {
    const { value } = await mammoth.extractRawText({ buffer });
    return value;
  }
  if (lower.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  }
  throw new Error("ดึงหัวข้ออัตโนมัติได้เฉพาะไฟล์ PDF หรือ DOCX (ไฟล์ .doc เก่าไม่รองรับ)");
}
