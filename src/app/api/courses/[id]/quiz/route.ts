import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/db";
import { quizzes } from "@/db/schema/latihan";
import { logAudit } from "@/lib/audit";
import { isUuid, isUniqueViolation, loadCourse } from "@/lib/latihan-service";
import { quizBodySchema } from "@/lib/validators/latihan";

// Cipta kuiz akhir untuk kursus (CMS). Satu kuiz akhir sahaja per kursus (UNIQUE course+kind).
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Tiada sesi log masuk." }, { status: 401 });
  }
  if (!isUuid(params.id)) {
    return Response.json({ error: "Kursus tidak dijumpai." }, { status: 404 });
  }
  const course = await loadCourse(params.id);
  if (!course) {
    return Response.json({ error: "Kursus tidak dijumpai." }, { status: 404 });
  }

  const allowed = await can(session.user, "create", "quiz", {
    negeriId: course.negeriId ?? undefined,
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
  const parsed = quizBodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data tidak sah." }, { status: 400 });
  }
  const data = parsed.data;
  const actorId = session.user.id;

  try {
    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(quizzes)
        .values({
          courseId: course.id,
          kind: "akhir",
          passingScore: data.passingScore,
          attemptsAllowed: data.attemptsAllowed,
          questions: data.questions,
        })
        .returning();
      await logAudit(
        {
          userId: actorId,
          action: "quiz.create",
          entityType: "quiz",
          entityId: row.id,
          after: { courseId: course.id, passingScore: data.passingScore, soalan: data.questions.length },
        },
        tx,
      );
      return row;
    });
    return Response.json({ item: created }, { status: 201 });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return Response.json({ error: "Kuiz akhir untuk kursus ini sudah wujud." }, { status: 409 });
    }
    throw err;
  }
}
