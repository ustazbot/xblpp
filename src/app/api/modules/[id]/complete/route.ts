import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { courseModules, moduleProgress } from "@/db/schema/latihan";
import { logAudit } from "@/lib/audit";
import { isUuid, loadActiveRegistration, tryMarkCourseCompleted } from "@/lib/latihan-service";

// Tandakan topik selesai. Idempotent: panggilan berulang tak menulis dua kali.
// Lepas tandakan, cuba tandakan kursus lengkap dalam transaksi yang sama.
export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Tiada sesi log masuk." }, { status: 401 });
  }
  const userId = session.user.id;
  if (!isUuid(params.id)) {
    return Response.json({ error: "Topik tidak dijumpai." }, { status: 404 });
  }

  const [mod] = await db
    .select({ id: courseModules.id, courseId: courseModules.courseId, status: courseModules.status })
    .from(courseModules)
    .where(eq(courseModules.id, params.id))
    .limit(1);
  if (!mod || mod.status !== "published") {
    return Response.json({ error: "Topik tidak dijumpai." }, { status: 404 });
  }
  if (!(await loadActiveRegistration(db, userId, mod.courseId))) {
    return Response.json({ error: "Tiada akses." }, { status: 403 });
  }

  const result = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(moduleProgress)
      .values({ userId, moduleId: mod.id })
      .onConflictDoNothing({ target: [moduleProgress.userId, moduleProgress.moduleId] })
      .returning();

    if (inserted) {
      await logAudit(
        {
          userId,
          action: "module.complete",
          entityType: "course_module",
          entityId: mod.id,
          after: { courseId: mod.courseId },
        },
        tx,
      );
    }

    const courseCompleted = await tryMarkCourseCompleted(tx, userId, mod.courseId);
    return { newlyCompleted: !!inserted, courseCompleted };
  });

  return Response.json({ completed: true, ...result });
}
