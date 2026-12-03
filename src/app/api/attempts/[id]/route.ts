import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { quizAttempts } from "@/db/schema/latihan";
import { stripAnswers, validateAnswers, type Answers } from "@/lib/latihan-rules";
import {
  countSubmittedAttempts,
  loadOwnedAttempt,
  parseStoredQuestions,
} from "@/lib/latihan-service";
import { answersBodySchema } from "@/lib/validators/latihan";

// Baca cubaan sendiri. Jawapan betul tak pernah dipulangkan.
export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Tiada sesi log masuk." }, { status: 401 });
  }

  const row = await loadOwnedAttempt(params.id, session.user.id);
  if (!row) {
    return Response.json({ error: "Cubaan tidak dijumpai." }, { status: 404 });
  }

  const questions = parseStoredQuestions(row.quiz.questions);
  const used = await countSubmittedAttempts(db, row.quiz.id, session.user.id);

  return Response.json({
    attempt: {
      id: row.attempt.id,
      attemptNo: row.attempt.attemptNo,
      status: row.attempt.status,
      answers: row.attempt.answers,
      score: row.attempt.score,
      passed: row.attempt.passed,
    },
    questions: stripAnswers(questions),
    attemptsUsed: used,
    attemptsAllowed: row.quiz.attemptsAllowed,
  });
}

// Autosave jawapan. Hanya untuk cubaan dalam proses. Tak tulis audit (lihat nota laporan).
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Tiada sesi log masuk." }, { status: 401 });
  }

  const row = await loadOwnedAttempt(params.id, session.user.id);
  if (!row) {
    return Response.json({ error: "Cubaan tidak dijumpai." }, { status: 404 });
  }
  if (row.attempt.status !== "dalam_proses") {
    return Response.json({ error: "Cubaan ini sudah dihantar." }, { status: 409 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "Badan permintaan bukan JSON yang sah." }, { status: 400 });
  }
  const parsed = answersBodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak sah." },
      { status: 400 },
    );
  }

  const questions = parseStoredQuestions(row.quiz.questions);
  const incoming: Answers = parsed.data.answers;
  const problem = validateAnswers(questions, incoming);
  if (problem) {
    return Response.json({ error: problem }, { status: 400 });
  }

  const merged: Answers = { ...(row.attempt.answers as Answers), ...incoming };
  const [updated] = await db
    .update(quizAttempts)
    .set({ answers: merged })
    .where(eq(quizAttempts.id, row.attempt.id))
    .returning({ id: quizAttempts.id, answers: quizAttempts.answers });

  return Response.json({ attempt: updated, savedAt: new Date().toISOString() });
}
