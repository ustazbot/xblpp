// Akses data & logik mutasi latihan. Semua mutasi guna transaksi + logAudit
// dalam transaksi yang sama (spec Seksyen 17: logAudit pada setiap mutasi).
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  courses,
  courseModules,
  moduleProgress,
  quizAttempts,
  quizzes,
  registrations,
} from "@/db/schema/latihan";
import { logAudit } from "@/lib/audit";
import { isCourseComplete, isQuizEditLocked } from "@/lib/latihan-rules";
import { questionsSchema, type QuizQuestion } from "@/lib/validators/latihan";

// Boleh db biasa atau transaksi (tx) — kedua-duanya ada method ini.
export type DbExecutor = Pick<typeof db, "select" | "insert" | "update">;

export function parseStoredQuestions(raw: unknown): QuizQuestion[] {
  // Data dari DB dipercayai selepas validasi tulis; gagal di sini = data rosak.
  return questionsSchema.parse(raw);
}

// Parameter laluan bukan UUID → 404 (elak ralat Postgres "invalid input syntax for type uuid").
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function isUniqueViolation(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const direct = (err as { code?: unknown }).code;
  const cause = (err as { cause?: { code?: unknown } }).cause?.code;
  return direct === "23505" || cause === "23505";
}

export async function loadCourse(id: string) {
  if (!isUuid(id)) return null;
  const [course] = await db
    .select({
      id: courses.id,
      negeriId: courses.negeriId,
      status: courses.status,
      deliveryMode: courses.deliveryMode,
    })
    .from(courses)
    .where(and(eq(courses.id, id), isNull(courses.deletedAt)))
    .limit(1);
  return course ?? null;
}

export async function loadActiveRegistration(ex: DbExecutor, userId: string, courseId: string) {
  const [reg] = await ex
    .select()
    .from(registrations)
    .where(
      and(
        eq(registrations.courseId, courseId),
        eq(registrations.userId, userId),
        eq(registrations.status, "diluluskan"),
      ),
    )
    .limit(1);
  return reg ?? null;
}

export async function loadQuiz(id: string) {
  if (!isUuid(id)) return null;
  const [quiz] = await db.select().from(quizzes).where(eq(quizzes.id, id)).limit(1);
  return quiz ?? null;
}

// Cubaan milik pengguna ini sahaja. Cubaan orang lain dibalas 404 (elak enumerasi).
export async function loadOwnedAttempt(attemptId: string, userId: string) {
  if (!isUuid(attemptId)) return null;
  const [row] = await db
    .select({ attempt: quizAttempts, quiz: quizzes })
    .from(quizAttempts)
    .innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
    .where(and(eq(quizAttempts.id, attemptId), eq(quizAttempts.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function countSubmittedAttempts(ex: DbExecutor, quizId: string, userId: string) {
  const rows = await ex
    .select({ id: quizAttempts.id })
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.quizId, quizId),
        eq(quizAttempts.userId, userId),
        eq(quizAttempts.status, "dihantar"),
      ),
    );
  return rows.length;
}

// Untuk CMS (Langkah 4): true jika soalan kuiz masih boleh diedit.
export async function isQuizEditable(ex: DbExecutor, quizId: string): Promise<boolean> {
  const rows = await ex
    .select({ id: quizAttempts.id })
    .from(quizAttempts)
    .where(and(eq(quizAttempts.quizId, quizId), eq(quizAttempts.status, "dihantar")))
    .limit(1);
  return !isQuizEditLocked(rows.length);
}

// Lengkap kursus = semua topik published selesai + kuiz akhir lulus, dalam satu transaksi.
// Dipanggil selepas topik selesai dan selepas kuiz lulus. Idempotent (tak tulis dua kali).
export async function tryMarkCourseCompleted(
  ex: DbExecutor,
  userId: string,
  courseId: string,
): Promise<boolean> {
  const reg = await loadActiveRegistration(ex, userId, courseId);
  if (!reg || reg.completedAt) return false;

  const published = await ex
    .select({ id: courseModules.id })
    .from(courseModules)
    .where(and(eq(courseModules.courseId, courseId), eq(courseModules.status, "published")));
  const publishedIds = published.map((r) => r.id);

  const done =
    publishedIds.length === 0
      ? []
      : await ex
          .select({ moduleId: moduleProgress.moduleId })
          .from(moduleProgress)
          .where(
            and(eq(moduleProgress.userId, userId), inArray(moduleProgress.moduleId, publishedIds)),
          );

  const [passedFinal] = await ex
    .select({ id: quizAttempts.id })
    .from(quizAttempts)
    .innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
    .where(
      and(
        eq(quizzes.courseId, courseId),
        eq(quizzes.kind, "akhir"),
        eq(quizAttempts.userId, userId),
        eq(quizAttempts.passed, true),
      ),
    )
    .limit(1);

  const complete = isCourseComplete(
    publishedIds,
    done.map((r) => r.moduleId),
    !!passedFinal,
  );
  if (!complete) return false;

  const now = new Date();
  await ex
    .update(registrations)
    .set({ completedAt: now, updatedAt: now })
    .where(eq(registrations.id, reg.id));
  await logAudit(
    {
      userId,
      action: "registration.complete",
      entityType: "registration",
      entityId: reg.id,
      after: { courseId, completedAt: now.toISOString() },
    },
    ex,
  );
  return true;
}
