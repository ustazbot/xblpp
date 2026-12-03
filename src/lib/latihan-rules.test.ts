// Self-check ringkas — jalankan: npx tsx src/lib/latihan-rules.test.ts
import assert from "node:assert/strict";
import {
  canStartAttempt,
  gradeAttempt,
  isAutoApprovedDelivery,
  isCourseComplete,
  isPassed,
  isQuizEditLocked,
  stripAnswers,
  validateAnswers,
} from "./latihan-rules";
import {
  createModuleSchema,
  paginationSchema,
  questionsSchema,
  type QuizQuestion,
} from "./validators/latihan";

const questions: QuizQuestion[] = [
  {
    id: "q1",
    teks: "2 + 2?",
    pilihan: [
      { id: "a", teks: "3" },
      { id: "b", teks: "4" },
    ],
    jawapanBetul: "b",
  },
  {
    id: "q2",
    teks: "Ibu negara Malaysia?",
    pilihan: [
      { id: "a", teks: "KL" },
      { id: "b", teks: "Putrajaya" },
      { id: "c", teks: "Ipoh" },
    ],
    jawapanBetul: "a",
  },
  {
    id: "q3",
    teks: "Hari dalam seminggu?",
    pilihan: [
      { id: "a", teks: "5" },
      { id: "b", teks: "7" },
    ],
    jawapanBetul: "b",
  },
];

// Soalan dengan jawapan betul tak wujud dalam pilihan → mesti ditolak
assert.equal(
  questionsSchema.safeParse([
    { id: "x", teks: "t", pilihan: [{ id: "a", teks: "A" }, { id: "b", teks: "B" }], jawapanBetul: "z" },
  ]).success,
  false,
);
assert.equal(questionsSchema.safeParse(questions).success, true);

// Jawapan betul tak boleh bocor ke client
const client = stripAnswers(questions);
assert.equal(JSON.stringify(client).includes("jawapanBetul"), false);
assert.deepEqual(client[0].pilihan, [
  { id: "a", teks: "3" },
  { id: "b", teks: "4" },
]);

// Validasi jawapan: id soalan & pilihan mesti wujud
assert.equal(validateAnswers(questions, { q1: "b" }), null);
assert.equal(validateAnswers(questions, {}), null);
assert.match(validateAnswers(questions, { q9: "a" }) ?? "", /tidak dikenali/);
assert.match(validateAnswers(questions, { q1: "z" }) ?? "", /tidak sah/);

// Penggredan: 2 betul daripada 3 = 67%
const g = gradeAttempt(questions, { q1: "b", q2: "a", q3: "a" });
assert.deepEqual(g, { correct: 2, total: 3, score: 67 });
assert.equal(gradeAttempt(questions, {}).score, 0);
assert.equal(gradeAttempt(questions, { q1: "b", q2: "a", q3: "b" }).score, 100);

// Lulus = skor >= passing score (peratus)
assert.equal(isPassed(67, 70), false);
assert.equal(isPassed(70, 70), true);

// Had cubaan
assert.equal(canStartAttempt(2, 3), true);
assert.equal(canStartAttempt(3, 3), false);

// Kunci edit kuiz selepas ada cubaan dihantar
assert.equal(isQuizEditLocked(0), false);
assert.equal(isQuizEditLocked(1), true);

// Auto-lulus hanya online_rakaman
assert.equal(isAutoApprovedDelivery("online_rakaman"), true);
assert.equal(isAutoApprovedDelivery("fizikal"), false);
assert.equal(isAutoApprovedDelivery("online_live"), false);

// Lengkap kursus
assert.equal(isCourseComplete([], [], true), false, "kursus tanpa topik tak boleh lengkap");
assert.equal(isCourseComplete(["a", "b"], ["a"], true), false, "topik belum habis");
assert.equal(isCourseComplete(["a", "b"], ["a", "b"], false), false, "kuiz akhir belum lulus");
assert.equal(isCourseComplete(["a", "b"], ["a", "b"], true), true);
assert.equal(isCourseComplete(["a", "b"], ["a", "b", "x"], true), true, "topik luar senarai diabaikan");

// Topik diterbitkan mesti ada kandungan; draf boleh kosong
assert.equal(createModuleSchema.safeParse({ title: "Topik 1" }).success, true);
assert.equal(createModuleSchema.safeParse({ title: "Topik 1", status: "published" }).success, false);
assert.equal(
  createModuleSchema.safeParse({ title: "Topik 1", status: "published", kandungan: "Nota" }).success,
  true,
);
assert.equal(
  createModuleSchema.safeParse({ title: "Topik 1", status: "published", youtubeVideoId: "dQw4w9WgXcQ" })
    .success,
  true,
);
assert.equal(
  createModuleSchema.safeParse({ title: "Topik 1", youtubeVideoId: "pendek" }).success,
  false,
);

// Pagination wajib dan terhad
assert.deepEqual(paginationSchema.parse({}), { page: 1, limit: 20 });
assert.equal(paginationSchema.safeParse({ limit: "51" }).success, false);

console.log("latihan-rules.test.ts: semua assertion lulus");
