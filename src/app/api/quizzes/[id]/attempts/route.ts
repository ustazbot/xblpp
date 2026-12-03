import { NextRequest } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/db";
import { quizAttempts } from "@/db/schema/latihan";
import { logAudit } from "@/lib/audit";
import { canStartAttempt, stripAnswers } from "@/lib/latihan-rules";
import {
  countSubmittedAttempts,
  isUniqueViolation,
  loadActiveRegistration,
  loadQuiz,
  parseStoredQuestions,
} from "@/lib/latihan-service";

// Mula cubaan baharu, atau sambung cubaan dalam proses (selepas login semula).
// UNIQUE partial index + transaksi menghalang dua cubaan serentak.
export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Tiada sesi log masuk." }, { status: 401 });
  }
  const userId = session.user.id;

  const allowed = await can(session.user, "read", "quiz");
  if (!allowed) {
    return Response.json({ error: "Tiada akses." }, { status: 403 });
  }

  const quiz = await loadQuiz(params.id);
  if (!quiz) {
    return Response.json({ error: "Kuiz tidak dijumpai." }, { status: 404 });
  }
  if (quiz.kind !== "akhir") {
    return Response.json({ error: "Penilaian awal belum disokong." }, { status: 400 });
  }
  if (!(await loadActiveRegistration(db, userId, quiz.courseId))) {
    return Response.json({ error: "Tiada akses." }, { status: 403 });
  }

  const questions = parseStoredQuestions(quiz.questions);

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(quizAttempts)
        .where(
          and(
            eq(quizAttempts.quizId, quiz.id),
            eq(quizAttempts.userId, userId),
            eq(quizAttempts.status, "dalam_proses"),
          ),
        )
        .limit(1);

      const used = await countSubmittedAttempts(tx, quiz.id, userId);
      if (existing) {
        return { attempt: existing, created: false, used };
      }
      if (!canStartAttempt(used, quiz.attemptsAllowed)) {
        return { attempt: null, created: false, used };
      }

      const [maxRow] = await tx
        .select({ m: sql<number>`coalesce(max(${quizAttempts.attemptNo}), 0)` })
        .from(quizAttempts)
        .where(and(eq(quizAttempts.quizId, quiz.id), eq(quizAttempts.userId, userId)));
      const attemptNo = Number(maxRow?.m ?? 0) + 1;

      const [attempt] = await tx
        .insert(quizAttempts)
        .values({ quizId: quiz.id, userId, attemptNo, status: "dalam_proses" })
        .returning();

      await logAudit(
        {
          userId,
          action: "quiz.attempt.start",
          entityType: "quiz_attempt",
          entityId: attempt.id,
          after: { quizId: quiz.id, attemptNo },
        },
        tx,
      );
      return { attempt, created: true, used };
    });

    if (!result.attempt) {
      return Response.json(
        { error: "Had cubaan untuk kuiz ini sudah habis." },
        { status: 409 },
      );
    }

    return Response.json(
      {
        attempt: {
          id: result.attempt.id,
          attemptNo: result.attempt.attemptNo,
          status: result.attempt.status,
          answers: result.attempt.answers,
        },
        questions: stripAnswers(questions),
        attemptsUsed: result.used,
        attemptsAllowed: quiz.attemptsAllowed,
      },
      { status: result.created ? 201 : 200 },
    );
  } catch (err) {
    if (isUniqueViolation(err)) {
      return Response.json(
        { error: "Cubaan dalam proses sudah wujud. Muat semula halaman." },
        { status: 409 },
      );
    }
    throw err;
  }
}
