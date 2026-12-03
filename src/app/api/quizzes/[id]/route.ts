import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/db";
import { courses, quizzes } from "@/db/schema/latihan";
import { logAudit } from "@/lib/audit";
import { isQuizEditable, isUuid } from "@/lib/latihan-service";
import { quizPatchSchema } from "@/lib/validators/latihan";

// Kemas kini kuiz (CMS). Soalan dikunci selepas ada cubaan dihantar (spec Langkah 3).
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Tiada sesi log masuk." }, { status: 401 });
  }
  if (!isUuid(params.id)) {
    return Response.json({ error: "Kuiz tidak dijumpai." }, { status: 404 });
  }

  const [row] = await db
    .select({ quiz: quizzes, negeriId: courses.negeriId })
    .from(quizzes)
    .innerJoin(courses, eq(courses.id, quizzes.courseId))
    .where(eq(quizzes.id, params.id))
    .limit(1);
  if (!row) {
    return Response.json({ error: "Kuiz tidak dijumpai." }, { status: 404 });
  }

  const allowed = await can(session.user, "update", "quiz", {
    negeriId: row.negeriId ?? undefined,
  });
  if (!allowed) {
    return Response.json({ error: "Tiada akses." }, { status: 403 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "Badan permintaan bukan JSON yang sah." }, { status: 400 });
  }
  const parsed = quizPatchSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data tidak sah." }, { status: 400 });
  }
  const patch = parsed.data;

  if (patch.questions !== undefined && !(await isQuizEditable(db, row.quiz.id))) {
    return Response.json(
      { error: "Soalan dikunci kerana sudah ada cubaan dihantar." },
      { status: 409 },
    );
  }

  const actorId = session.user.id;
  const updated = await db.transaction(async (tx) => {
    const [next] = await tx
      .update(quizzes)
      .set({
        passingScore: patch.passingScore ?? row.quiz.passingScore,
        attemptsAllowed: patch.attemptsAllowed ?? row.quiz.attemptsAllowed,
        questions: patch.questions ?? row.quiz.questions,
      })
      .where(eq(quizzes.id, row.quiz.id))
      .returning();
    await logAudit(
      {
        userId: actorId,
        action: "quiz.update",
        entityType: "quiz",
        entityId: row.quiz.id,
        before: {
          passingScore: row.quiz.passingScore,
          attemptsAllowed: row.quiz.attemptsAllowed,
        },
        after: {
          passingScore: next.passingScore,
          attemptsAllowed: next.attemptsAllowed,
          soalanDikemaskini: patch.questions !== undefined,
        },
      },
      tx,
    );
    return next;
  });

  return Response.json({ item: updated });
}
