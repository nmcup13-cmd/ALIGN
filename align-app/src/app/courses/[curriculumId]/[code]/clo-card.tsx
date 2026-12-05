"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { deleteClo, toggleCloPloMapping, suggestPlosForClo } from "./actions";

export interface CloCardItem {
  code: string;
  description: string;
  plos: { code: string; bound: boolean }[];
}

interface Suggestion {
  plo_id: string;
  confidence: number;
  reasoning: string;
}

export function CloCard({ clo, hidden }: { clo: CloCardItem; hidden: { curriculum_id: string; code: string } }) {
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Bind/unbind a PLO without a full-page form post, so we can show clear feedback
  // ("กำลังบันทึก…" → "✓ ผูก PLO6 แล้ว") instead of a silent chip colour change.
  function handleToggle(ploCode: string, bind: boolean) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      try {
        const fd = new FormData();
        fd.set("curriculum_id", hidden.curriculum_id);
        fd.set("code", hidden.code);
        fd.set("clo_code", clo.code);
        fd.set("plo_code", ploCode);
        fd.set("action", bind ? "bind" : "unbind");
        await toggleCloPloMapping(fd);
        setNotice(bind ? `✓ ผูก ${clo.code} กับ ${ploCode} เรียบร้อยแล้ว` : `ยกเลิกการผูก ${ploCode} แล้ว`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "บันทึกการผูก PLO ไม่สำเร็จ");
      }
    });
  }

  async function handleSuggest() {
    setLoading(true);
    setError(null);
    try {
      const result = await suggestPlosForClo(hidden.curriculum_id, hidden.code, clo.code);
      setSuggestions(result);
      if (result.length === 0) setError("AI ไม่พบ PLO ที่เข้ากับ CLO นี้เป็นพิเศษ");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ให้ AI แนะนำ PLO ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  const suggestionByPlo = new Map((suggestions ?? []).map((s) => [s.plo_id, s]));
  const boundCodes = clo.plos.filter((p) => p.bound).map((p) => p.code);
  const boundSet = new Set(boundCodes);

  return (
    <div className="flex flex-col gap-3 rounded-md border border-border-default bg-bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-mono text-body-sm">{clo.code}</span>
          <span className="text-body-sm">{clo.description}</span>
        </div>
        <form
          action={deleteClo}
          onSubmit={(e) => {
            if (!confirm(`ลบ ${clo.code} "${clo.description}" ใช่หรือไม่? ประวัติผลจับคู่ AI เดิมจะยังเก็บไว้ แต่ CLO นี้จะถูกซ่อนออกจากรายการที่ใช้งานอยู่`)) {
              e.preventDefault();
            }
          }}
        >
          <input type="hidden" name="curriculum_id" value={hidden.curriculum_id} />
          <input type="hidden" name="code" value={hidden.code} />
          <input type="hidden" name="clo_code" value={clo.code} />
          <Button type="submit" variant="danger" className="px-3 py-1">
            ลบ
          </Button>
        </form>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-caption text-text-secondary">เลือก PLO ที่ผูก</span>
          <Button type="button" variant="ghost" className="px-2 py-0.5 text-caption" onClick={handleSuggest} disabled={loading}>
            {loading ? "กำลังให้ AI แนะนำ..." : "ให้ AI แนะนำ PLO"}
          </Button>
        </div>
        <p className="text-caption text-text-secondary">
          คลิก PLO เพื่อ<b>ผูก</b> · คลิก PLO ที่มีเครื่องหมาย ✓ อีกครั้งเพื่อ<b>ยกเลิกการผูก</b>
        </p>
        <div className="flex flex-wrap gap-2">
          {clo.plos.map((plo) => {
            const suggestion = suggestionByPlo.get(plo.code);
            const suggestedNotBound = suggestion && !plo.bound;
            return (
              <button
                key={plo.code}
                type="button"
                disabled={isPending}
                onClick={() => handleToggle(plo.code, !plo.bound)}
                title={
                  plo.bound
                    ? `ผูกแล้ว — คลิกเพื่อยกเลิก`
                    : suggestion
                      ? `AI แนะนำ (${suggestion.confidence}%): ${suggestion.reasoning} — คลิกเพื่อผูก`
                      : "คลิกเพื่อผูก"
                }
                className={`cursor-pointer disabled:cursor-wait disabled:opacity-60 ${
                  plo.bound
                    ? "rounded-sm border border-primary-green bg-primary-green px-2 py-0.5 font-mono text-caption text-white"
                    : suggestedNotBound
                      ? "rounded-sm border border-dashed border-status-draft bg-status-draft-tint px-2 py-0.5 font-mono text-caption text-status-draft"
                      : "rounded-sm border border-border-default bg-bg-surface px-2 py-0.5 font-mono text-caption text-text-primary hover:border-border-strong"
                }`}
              >
                {plo.bound ? "✓ " : ""}
                {plo.code}
                {suggestedNotBound ? ` · AI ${suggestion.confidence}%` : ""}
              </button>
            );
          })}
        </div>

        <p className="text-caption" aria-live="polite">
          {isPending ? (
            <span className="text-text-secondary">กำลังบันทึก…</span>
          ) : boundCodes.length > 0 ? (
            <span className="text-primary-green">
              ผูกแล้ว {boundCodes.length} PLO: {boundCodes.join(", ")}
            </span>
          ) : (
            <span className="text-status-gap">ยังไม่ได้ผูก PLO</span>
          )}
        </p>
        {notice && <p className="text-caption font-medium text-primary-green" aria-live="polite">{notice}</p>}

        {error && <p className="text-caption text-status-gap">{error}</p>}
        {suggestions && suggestions.length > 0 && (
          <div className="mt-1 flex flex-col gap-1 rounded-sm bg-bg-surface-sunken p-2">
            <p className="text-caption font-medium text-text-secondary">
              คำแนะนำจาก AI (จะผูกก็ต่อเมื่อคุณคลิกชิป PLO ด้านบนเอง)
            </p>
            {suggestions.map((s) => (
              <p key={s.plo_id} className="text-caption text-text-secondary">
                <span className="font-mono">{s.plo_id}</span> ({s.confidence}%) — {s.reasoning}
                {boundSet.has(s.plo_id) && <span className="ml-2 font-medium text-primary-green">✓ ผูกแล้ว</span>}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
