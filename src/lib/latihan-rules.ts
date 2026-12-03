// Logik latihan tanpa DB — boleh diuji tanpa Postgres.
// Rujuk spec Slice A Langkah 3: grading di server sahaja, attempts_allowed dan
// passing_score dikuatkuasa di app layer, jawapan betul tak pernah dihantar ke client.
import type { QuizQuestion } from "@/lib/validators/latihan";

export type ClientQuestion = {
  id: string;
  teks: string;
  pilihan: { id: string; teks: string }[];
};

export type Answers = Record<string, string>;

// Buang jawapan betul sebelum soalan dihantar ke client.
export function stripAnswers(questions: QuizQuestion[]): ClientQuestion[] {
  return questions.map((q) => ({
    id: q.id,
    teks: q.teks,
    pilihan: q.pilihan.map((p) => ({ id: p.id, teks: p.teks })),
  }));
}

// Setiap jawapan mesti merujuk soalan dan pilihan yang wujud. Jawapan separa dibenarkan.
export function validateAnswers(questions: QuizQuestion[], answers: Answers): string | null {
  const byId = new Map(questions.map((q) => [q.id, q]));
  for (const [qid, cid] of Object.entries(answers)) {
    const q = byId.get(qid);
    if (!q) return `Soalan tidak dikenali: ${qid}`;
    if (!q.pilihan.some((p) => p.id === cid)) return `Pilihan tidak sah untuk soalan ${qid}`;
  }
  return null;
}

// Skor = peratus jawapan betul (0–100). Soalan tak dijawab dikira salah.
export function gradeAttempt(questions: QuizQuestion[], answers: Answers) {
  const total = questions.length;
  const correct = questions.filter((q) => answers[q.id] === q.jawapanBetul).length;
  const score = total === 0 ? 0 : Math.round((correct / total) * 100);
  return { correct, total, score };
}

// passing_score ialah peratus (0–100).
export function isPassed(score: number, passingScore: number): boolean {
  return score >= passingScore;
}

export function canStartAttempt(attemptsUsed: number, attemptsAllowed: number): boolean {
  return attemptsUsed < attemptsAllowed;
}

// Soalan kuiz tak boleh diedit selepas ada sekurang-kurangnya satu cubaan dihantar.
export function isQuizEditLocked(submittedAttempts: number): boolean {
  return submittedAttempts > 0;
}

// Daftar sendiri auto-lulus hanya untuk online_rakaman (spec Langkah 3).
export function isAutoApprovedDelivery(deliveryMode: string): boolean {
  return deliveryMode === "online_rakaman";
}

// Lengkap = semua topik published selesai DAN kuiz akhir lulus.
// Kursus tanpa topik published tak boleh lengkap (elak auto-lengkap kursus kosong).
export function isCourseComplete(
  publishedModuleIds: string[],
  completedModuleIds: string[],
  hasPassedFinalQuiz: boolean,
): boolean {
  if (publishedModuleIds.length === 0 || !hasPassedFinalQuiz) return false;
  const done = new Set(completedModuleIds);
  return publishedModuleIds.every((id) => done.has(id));
}
