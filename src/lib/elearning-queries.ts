// Bacaan data untuk halaman peserta e-Learning (server component). Mutasi guna API.
import { and, asc, count, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  courseModules,
  courses,
  moduleProgress,
  quizAttempts,
  quizzes,
  registrations,
} from "@/db/schema/latihan";

// Kursus published + pendaftaran pengguna (jika ada). Pagination wajib.
export async function listPublishedCourses(userId: string, page: number, limit: number) {
  const where = and(eq(courses.status, "published"), isNull(courses.deletedAt));
  const [totalRow] = await db.select({ total: count() }).from(courses).where(where);
  const items = await db
    .select({
      id: courses.id,
      courseCode: courses.courseCode,
      title: courses.title,
      description: courses.description,
      deliveryMode: courses.deliveryMode,
      regStatus: registrations.status,
      regCompletedAt: registrations.completedAt,
    })
    .from(courses)
    .leftJoin(
      registrations,
      and(eq(registrations.courseId, courses.id), eq(registrations.userId, userId)),
    )
    .where(where)
    .orderBy(asc(courses.courseCode))
    .limit(limit)
    .offset((page - 1) * limit);
  return { items, total: Number(totalRow?.total ?? 0) };
}

export type ProgressRow = {
  courseId: string;
  title: string;
  completedAt: Date | null;
  totalTopics: number;
  doneTopics: number;
  quiz: {
    id: string;
    passingScore: number;
    attemptsAllowed: number;
    attemptsUsed: number;
    bestScore: number | null;
    passed: boolean;
  } | null;
};

// Kemajuan untuk semua kursus yang pengguna didaftar & diluluskan.
export async function getUserProgress(userId: string): Promise<ProgressRow[]> {
  const regs = await db
    .select({
      courseId: registrations.courseId,
      title: courses.title,
      completedAt: registrations.completedAt,
    })
    .from(registrations)
    .innerJoin(courses, eq(courses.id, registrations.courseId))
    .where(and(eq(registrations.userId, userId), eq(registrations.status, "diluluskan")));
  if (regs.length === 0) return [];

  const courseIds = regs.map((r) => r.courseId);
  const [mods, done, quizRows, attempts] = await Promise.all([
    db
      .select({ id: courseModules.id, courseId: courseModules.courseId })
      .from(courseModules)
      .where(and(inArray(courseModules.courseId, courseIds), eq(courseModules.status, "published"))),
    db
      .select({ moduleId: moduleProgress.moduleId })
      .from(moduleProgress)
      .where(eq(moduleProgress.userId, userId)),
    db
      .select({
        id: quizzes.id,
        courseId: quizzes.courseId,
        passingScore: quizzes.passingScore,
        attemptsAllowed: quizzes.attemptsAllowed,
      })
      .from(quizzes)
      .where(and(inArray(quizzes.courseId, courseIds), eq(quizzes.kind, "akhir"))),
    db
      .select({
        quizId: quizAttempts.quizId,
        score: quizAttempts.score,
        passed: quizAttempts.passed,
        status: quizAttempts.status,
      })
      .from(quizAttempts)
      .where(eq(quizAttempts.userId, userId)),
  ]);

  const doneSet = new Set(done.map((d) => d.moduleId));
  return regs.map((r) => {
    const topics = mods.filter((m) => m.courseId === r.courseId);
    const quiz = quizRows.find((q) => q.courseId === r.courseId) ?? null;
    let quizView: ProgressRow["quiz"] = null;
    if (quiz && quiz.passingScore !== null) {
      const mine = attempts.filter((a) => a.quizId === quiz.id && a.status === "dihantar");
      const scores = mine.map((a) => a.score).filter((s): s is number => s !== null);
      quizView = {
        id: quiz.id,
        passingScore: quiz.passingScore,
        attemptsAllowed: quiz.attemptsAllowed,
        attemptsUsed: mine.length,
        bestScore: scores.length ? Math.max(...scores) : null,
        passed: mine.some((a) => a.passed === true),
      };
    }
    return {
      courseId: r.courseId,
      title: r.title,
      completedAt: r.completedAt,
      totalTopics: topics.length,
      doneTopics: topics.filter((t) => doneSet.has(t.id)).length,
      quiz: quizView,
    };
  });
}
