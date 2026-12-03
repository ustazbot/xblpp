"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ms } from "@/constants/ms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Pilihan = { id: string; teks: string };
type Soalan = { id: string; teks: string; pilihan: Pilihan[]; jawapanBetul: string };
export type CmsQuizInitial = { id: string; passingScore: number; attemptsAllowed: number; questions: Soalan[] };

const HURUF = ["a", "b", "c", "d", "e", "f"];
const MAX_PILIHAN = 6;

function soalanBaharu(): Soalan {
  return {
    id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    teks: "",
    pilihan: [
      { id: "a", teks: "" },
      { id: "b", teks: "" },
    ],
    jawapanBetul: "a",
  };
}

// Cipta atau kemas kini kuiz akhir (MCQ). Soalan dikunci jika sudah ada cubaan dihantar.
export function CmsQuizForm({
  courseId,
  initial,
  editable,
  disabled,
}: {
  courseId: string;
  initial: CmsQuizInitial | null;
  editable: boolean;
  disabled: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [passingScore, setPassingScore] = useState(initial?.passingScore ?? 70);
  const [attemptsAllowed, setAttemptsAllowed] = useState(initial?.attemptsAllowed ?? 3);
  const [soalan, setSoalan] = useState<Soalan[]>(initial?.questions ?? [soalanBaharu()]);
  const [mesej, setMesej] = useState<{ jenis: "ok" | "ralat"; teks: string } | null>(null);

  const soalanBoleh = !disabled && (initial === null || editable);

  function kemaskiniSoalan(idx: number, ganti: Partial<Soalan>) {
    setSoalan((prev) => prev.map((s, i) => (i === idx ? { ...s, ...ganti } : s)));
  }

  function kemaskiniPilihan(idx: number, pIdx: number, teks: string) {
    setSoalan((prev) =>
      prev.map((s, i) =>
        i === idx ? { ...s, pilihan: s.pilihan.map((p, j) => (j === pIdx ? { ...p, teks } : p)) } : s,
      ),
    );
  }

  function tambahPilihan(idx: number) {
    setSoalan((prev) =>
      prev.map((s, i) => {
        if (i !== idx || s.pilihan.length >= MAX_PILIHAN) return s;
        return { ...s, pilihan: [...s.pilihan, { id: HURUF[s.pilihan.length], teks: "" }] };
      }),
    );
  }

  function buangPilihan(idx: number, pIdx: number) {
    setSoalan((prev) =>
      prev.map((s, i) => {
        if (i !== idx || s.pilihan.length <= 2) return s;
        const baki = s.pilihan.filter((_, j) => j !== pIdx);
        const betul = baki.some((p) => p.id === s.jawapanBetul) ? s.jawapanBetul : baki[0].id;
        return { ...s, pilihan: baki, jawapanBetul: betul };
      }),
    );
  }

  function sahSoalan(): boolean {
    return soalan.every(
      (s) =>
        s.teks.trim().length > 0 &&
        s.pilihan.length >= 2 &&
        s.pilihan.every((p) => p.teks.trim().length > 0) &&
        s.pilihan.some((p) => p.id === s.jawapanBetul),
    );
  }

  async function simpan() {
    setMesej(null);
    if (!sahSoalan()) {
      setMesej({ jenis: "ralat", teks: ms.elearning.cms.soalanKosong });
      return;
    }
    const soalanBersih = soalan.map((s) => ({
      ...s,
      teks: s.teks.trim(),
      pilihan: s.pilihan.map((p) => ({ ...p, teks: p.teks.trim() })),
    }));

    let res: Response;
    if (initial) {
      const body: Record<string, unknown> = { passingScore, attemptsAllowed };
      if (editable) body.questions = soalanBersih;
      res = await fetch(`/api/quizzes/${initial.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    } else {
      res = await fetch(`/api/courses/${courseId}/quiz`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ passingScore, attemptsAllowed, questions: soalanBersih }),
      });
    }

    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setMesej({ jenis: "ralat", teks: body.error ?? ms.elearning.cms.ralat });
      return;
    }
    setMesej({ jenis: "ok", teks: ms.elearning.cms.disimpan });
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-6 rounded-lg border bg-card p-5">
      {initial === null && <p className="text-sm font-medium">{ms.elearning.cms.cipta}</p>}
      {initial !== null && !editable && (
        <p className="text-sm text-muted-foreground">{ms.elearning.cms.dikunci}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="kuiz-lulus">{ms.elearning.cms.markahLulus}</Label>
          <Input
            id="kuiz-lulus"
            type="number"
            min={0}
            max={100}
            value={passingScore}
            onChange={(e) => setPassingScore(Number(e.target.value))}
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="kuiz-had">{ms.elearning.cms.hadCubaan}</Label>
          <Input
            id="kuiz-had"
            type="number"
            min={1}
            max={10}
            value={attemptsAllowed}
            onChange={(e) => setAttemptsAllowed(Number(e.target.value))}
            disabled={disabled}
          />
        </div>
      </div>

      <ol className="space-y-5">
        {soalan.map((s, idx) => (
          <li key={s.id} className="space-y-3 rounded-md border p-4">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor={`soalan-${s.id}`}>
                {ms.elearning.cms.soalan} {idx + 1}
              </Label>
              {soalanBoleh && soalan.length > 1 && (
                <Button variant="ghost" size="sm" onClick={() => setSoalan((p) => p.filter((_, i) => i !== idx))}>
                  {ms.elearning.cms.hapus}
                </Button>
              )}
            </div>
            <Input
              id={`soalan-${s.id}`}
              value={s.teks}
              onChange={(e) => kemaskiniSoalan(idx, { teks: e.target.value })}
              placeholder={ms.elearning.cms.teksSoalan}
              disabled={!soalanBoleh}
              maxLength={2000}
            />
            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-muted-foreground">{ms.elearning.cms.pilihan}</legend>
              {s.pilihan.map((p, pIdx) => (
                <div key={p.id} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`betul-${s.id}`}
                    aria-label={`${ms.elearning.cms.jawapanBetul} ${p.id}`}
                    checked={s.jawapanBetul === p.id}
                    onChange={() => kemaskiniSoalan(idx, { jawapanBetul: p.id })}
                    disabled={!soalanBoleh}
                    className="h-4 w-4 accent-[#0E2142]"
                  />
                  <Input
                    value={p.teks}
                    onChange={(e) => kemaskiniPilihan(idx, pIdx, e.target.value)}
                    aria-label={`${ms.elearning.cms.pilihan} ${p.id}`}
                    disabled={!soalanBoleh}
                    maxLength={500}
                  />
                  {soalanBoleh && s.pilihan.length > 2 && (
                    <Button variant="ghost" size="sm" onClick={() => buangPilihan(idx, pIdx)}>
                      {ms.elearning.cms.hapus}
                    </Button>
                  )}
                </div>
              ))}
            </fieldset>
            {soalanBoleh && s.pilihan.length < MAX_PILIHAN && (
              <Button variant="outline" size="sm" onClick={() => tambahPilihan(idx)}>
                {ms.elearning.cms.tambahPilihan}
              </Button>
            )}
          </li>
        ))}
      </ol>

      {soalanBoleh && (
        <Button variant="outline" onClick={() => setSoalan((p) => [...p, soalanBaharu()])}>
          {ms.elearning.cms.tambahSoalan}
        </Button>
      )}

      {mesej && (
        <p role="alert" className={`text-sm ${mesej.jenis === "ralat" ? "text-destructive" : "text-muted-foreground"}`}>
          {mesej.teks}
        </p>
      )}

      {!disabled && (
        <Button onClick={() => void simpan()} disabled={pending}>
          {initial === null ? ms.elearning.cms.cipta : ms.elearning.cms.simpan}
        </Button>
      )}
    </div>
  );
}
