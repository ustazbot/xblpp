"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ms } from "@/constants/ms";
import { Button } from "@/components/ui/button";

type Pilihan = { id: string; teks: string };
type Soalan = { id: string; teks: string; pilihan: Pilihan[] };
type Cubaan = { id: string; attemptNo: number; status: string; answers: Record<string, string> };
type MulaBody = { attempt: Cubaan; questions: Soalan[]; attemptsUsed: number; attemptsAllowed: number };
type Keputusan = { score: number; passed: boolean; correct: number; total: number };
type Phase = "memuat" | "sedia" | "habis" | "selesai" | "ralat";
type SaveState = "idle" | "menyimpan" | "disimpan" | "ralat";

const DEBOUNCE_MS = 600;

export function QuizPlayer({
  quizId,
  courseId,
  courseTitle,
  passingScore,
}: {
  quizId: string;
  courseId: string;
  courseTitle: string;
  passingScore: number;
}) {
  const [phase, setPhase] = useState<Phase>("memuat");
  const [cubaan, setCubaan] = useState<Cubaan | null>(null);
  const [soalan, setSoalan] = useState<Soalan[]>([]);
  const [attemptsUsed, setAttemptsUsed] = useState(0);
  const [attemptsAllowed, setAttemptsAllowed] = useState(0);
  const [jawapan, setJawapan] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [keputusan, setKeputusan] = useState<Keputusan | null>(null);
  const [mesej, setMesej] = useState<string | null>(null);
  const [sahHantar, setSahHantar] = useState(false);
  const [hantar, setHantar] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Mula atau sambung cubaan (POST). Dipanggil semasa mula dan selepas "cubaan baharu".
  async function mula() {
    setPhase("memuat");
    setMesej(null);
    setKeputusan(null);
    setSahHantar(false);
    const res = await fetch(`/api/quizzes/${quizId}/attempts`, { method: "POST" });
    if (res.status === 409) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setMesej(body.error ?? ms.elearning.kuiz.habis);
      setPhase(body.error?.includes("sudah habis") ? "habis" : "ralat");
      return;
    }
    if (!res.ok) {
      setPhase("ralat");
      return;
    }
    const data = (await res.json()) as MulaBody;
    setCubaan(data.attempt);
    setSoalan(data.questions);
    setAttemptsUsed(data.attemptsUsed);
    setAttemptsAllowed(data.attemptsAllowed);
    setJawapan(data.attempt.answers ?? {});
    setSaveState("idle");
    setPhase("sedia");
  }

  useEffect(() => {
    void mula();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // Dengan sengaja hanya sekali semasa mount; mula() menangkap quizId semasa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Autosave: simpan jawapan penuh ke server selepas jeda pendek.
  async function simpan(id: string, a: Record<string, string>): Promise<boolean> {
    setSaveState("menyimpan");
    const res = await fetch(`/api/attempts/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ answers: a }),
    });
    setSaveState(res.ok ? "disimpan" : "ralat");
    return res.ok;
  }

  function pilih(qid: string, pid: string) {
    if (!cubaan || phase !== "sedia") return;
    const seterusnya = { ...jawapan, [qid]: pid };
    setJawapan(seterusnya);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void simpan(cubaan.id, seterusnya);
    }, DEBOUNCE_MS);
  }

  async function hantarKuiz() {
    if (!cubaan) return;
    setHantar(true);
    setMesej(null);
    if (timer.current) clearTimeout(timer.current);
    // Pastikan jawapan terakhir tersimpan sebelum penggredan di server.
    const ok = await simpan(cubaan.id, jawapan);
    if (!ok) {
      setHantar(false);
      setMesej(ms.elearning.kuiz.ralatSimpan);
      return;
    }
    const res = await fetch(`/api/attempts/${cubaan.id}/submit`, { method: "POST" });
    setHantar(false);
    if (!res.ok) {
      setMesej(ms.elearning.kuiz.ralatHantar);
      return;
    }
    const data = (await res.json()) as Keputusan;
    setKeputusan(data);
    setAttemptsUsed((n) => n + 1);
    setPhase("selesai");
  }

  if (phase === "memuat") {
    return <p className="text-sm text-el-muted">{ms.elearning.kuiz.pemuat}</p>;
  }

  if (phase === "habis" || phase === "ralat") {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm text-el-ink">
          {mesej ?? ms.elearning.kuiz.ralatMuat}
        </p>
        <Link href={`/latihan/modul/${courseId}`} className="text-sm font-semibold text-el-navy underline">
          {ms.elearning.kuiz.kembali}
        </Link>
      </div>
    );
  }

  if (phase === "selesai" && keputusan) {
    const boleh = attemptsUsed < attemptsAllowed;
    return (
      <div className="space-y-4 rounded-lg border border-el-line bg-white p-5">
        <p className="text-sm text-el-muted">{ms.elearning.kuiz.dihantar}</p>
        <p className="text-3xl font-semibold text-el-navy">
          {ms.elearning.kuiz.skor}: {keputusan.score}%
        </p>
        <p
          className={`text-sm font-semibold ${keputusan.passed ? "text-el-success" : "text-el-red"}`}
        >
          {keputusan.passed ? ms.elearning.kuiz.lulus : ms.elearning.kuiz.belumLulus} · {ms.elearning.kuiz.markahLulus}: {passingScore}%
        </p>
        <p className="text-sm text-el-muted">
          {ms.elearning.kuiz.baki}: {Math.max(attemptsAllowed - attemptsUsed, 0)} / {attemptsAllowed}
        </p>
        <div className="flex flex-wrap gap-3">
          {!keputusan.passed && boleh && (
            <Button onClick={() => void mula()}>{ms.elearning.kuiz.mulaSemula}</Button>
          )}
          <Link href={`/latihan/modul/${courseId}`} className="self-center text-sm font-semibold text-el-navy underline">
            {ms.elearning.kuiz.kembali}
          </Link>
        </div>
      </div>
    );
  }

  const dijawab = soalan.filter((s) => jawapan[s.id]).length;
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-el-muted">{courseTitle}</p>
        <p className="text-sm text-el-muted">
          {ms.elearning.kuiz.cubaan} {cubaan?.attemptNo ?? "-"} · {ms.elearning.kuiz.baki}:{" "}
          {Math.max(attemptsAllowed - attemptsUsed, 0)} / {attemptsAllowed} · {ms.elearning.kuiz.markahLulus}: {passingScore}%
        </p>
        <p className="text-xs text-el-muted" aria-live="polite">
          {saveState === "menyimpan" && ms.elearning.kuiz.menyimpan}
          {saveState === "disimpan" && ms.elearning.kuiz.autosimpan}
          {saveState === "ralat" && ms.elearning.kuiz.ralatSimpan}
          {` · ${dijawab}/${soalan.length}`}
        </p>
      </div>

      <ol className="space-y-5">
        {soalan.map((s, idx) => (
          <li key={s.id} className="rounded-lg border border-el-line bg-white p-4">
            <fieldset>
              <legend className="mb-3 text-sm font-semibold text-el-ink">
                {ms.elearning.kuiz.soalan} {idx + 1}. {s.teks}
              </legend>
              <div className="space-y-2">
                {s.pilihan.map((p) => {
                  const dipilih = jawapan[s.id] === p.id;
                  return (
                    <label
                      key={p.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm ${
                        dipilih ? "border-el-navy bg-el-navy-tint" : "border-el-line"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`soalan-${s.id}`}
                        value={p.id}
                        checked={dipilih}
                        onChange={() => pilih(s.id, p.id)}
                        disabled={phase !== "sedia" || hantar}
                        className="h-4 w-4 accent-[#0E2142]"
                      />
                      {p.teks}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </li>
        ))}
      </ol>

      {mesej && (
        <p role="alert" className="text-sm text-el-red">
          {mesej}
        </p>
      )}

      {!sahHantar ? (
        <Button onClick={() => setSahHantar(true)} disabled={hantar || dijawab === 0} className="bg-el-red hover:bg-el-red/90">
          {ms.elearning.kuiz.hantar}
        </Button>
      ) : (
        <div className="space-y-3 rounded-lg border border-el-line bg-white p-4">
          <p className="text-sm text-el-ink">{ms.elearning.kuiz.sahHantar}</p>
          <div className="flex gap-3">
            <Button onClick={() => void hantarKuiz()} disabled={hantar} className="bg-el-red hover:bg-el-red/90">
              {ms.elearning.kuiz.hantar}
            </Button>
            <Button variant="outline" onClick={() => setSahHantar(false)} disabled={hantar}>
              {ms.elearning.kuiz.batal}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
