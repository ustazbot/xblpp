import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { quizAttempts, quizzes } from "@/db/schema/latihan";
import { logAudit } from "@/lib/audit";
import { gradeAttempt, isPassed, type Answers } from "@/lib/latihan-rules";
import { isUuid, parseStoredQuestions, tryMarkCourseCompleted } from "@/lib/latihan-service";

// Hantar cubaan. Penggredan di server sahaja. Kunci baris cubaan (FOR UPDATE)
// supaya hantar dua kali serentak tak menggandakan skor.
export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Tiada sesi log masuk." }, { status: 401 });
  }
  const userId = session.user.id;
  if (!isUuid(params.id)) {
    return Response.json({ error: "Cubaan tidak dijumpai." }, { status: 404 });
  }

  const outcome = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ attempt: quizAttempts, quiz: quizzes })
      .from(quizAttempts)
      .innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
      .where(and(eq(quizAttempts.id, params.id), eq(quizAttempts.userId, userId)))
      .for("update")
      .limit(1);

    if (!row) return { kind: "not_found" as const };
    if (row.attempt.status !== "dalam_proses") return { kind: "conflict" as const };
    if (row.quiz.passingScore === null) {
      throw new Error(`Kuiz ${row.quiz.id} tiada passing_score; data rosak`);
    }

    const questions = parseStoredQuestions(row.quiz.questions);
    const { correct, total, score } = gradeAttempt(questions, row.attempt.answers as Answers);
    const passed = isPassed(score, row.quiz.passingScore);

    await tx
      .update(quizAttempts)
      .set({ status: "dihantar", score, passed, attemptedAt: new Date() })
      .where(eq(quizAttempts.id, row.attempt.id));

    await logAudit(
      {
        userId,
        action: "quiz.attempt.submit",
        entityType: "quiz_attempt",
        entityId: row.attempt.id,
        after: { quizId: row.quiz.id, attemptNo: row.attempt.attemptNo, score, passed },
      },
      tx,
    );

    if (passed && row.quiz.kind === "akhir") {
      await tryMarkCourseCompleted(tx, userId, row.quiz.courseId);
    }

    return { kind: "ok" as const, correct, total, score, passed };
  });

  if (outcome.kind === "not_found") {
    return Response.json({ error: "Cubaan tidak dijumpai." }, { status: 404 });
  }
  if (outcome.kind === "conflict") {
    return Response.json({ error: "Cubaan ini sudah dihantar." }, { status: 409 });
  }
  return Response.json({
    score: outcome.score,
    passed: outcome.passed,
    correct: outcome.correct,
    total: outcome.total,
  });
}
