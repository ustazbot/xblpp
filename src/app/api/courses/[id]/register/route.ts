import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/db";
import { registrations } from "@/db/schema/latihan";
import { logAudit } from "@/lib/audit";
import { isAutoApprovedDelivery } from "@/lib/latihan-rules";
import { loadCourse } from "@/lib/latihan-service";

// Daftar sendiri. Idempotent: panggilan kedua pulangkan rekod sedia ada (200), bukan ralat.
// online_rakaman → diluluskan terus. Mod lain → mohon (aliran kelulusan sedia ada).
export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Tiada sesi log masuk." }, { status: 401 });
  }

  const allowed = await can(session.user, "create", "registration");
  if (!allowed) {
    return Response.json({ error: "Tiada akses." }, { status: 403 });
  }

  const course = await loadCourse(params.id);
  if (!course) {
    return Response.json({ error: "Kursus tidak dijumpai." }, { status: 404 });
  }
  if (course.status !== "published") {
    return Response.json({ error: "Kursus belum diterbitkan." }, { status: 409 });
  }

  const userId = session.user.id;
  const status = isAutoApprovedDelivery(course.deliveryMode) ? "diluluskan" : "mohon";

  const result = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(registrations)
      .values({ courseId: course.id, userId, status })
      .onConflictDoNothing({ target: [registrations.courseId, registrations.userId] })
      .returning();

    if (inserted) {
      await logAudit(
        {
          userId,
          action: "registration.create",
          entityType: "registration",
          entityId: inserted.id,
          after: { courseId: course.id, status: inserted.status },
        },
        tx,
      );
      return { reg: inserted, created: true };
    }

    const [existing] = await tx
      .select()
      .from(registrations)
      .where(and(eq(registrations.courseId, course.id), eq(registrations.userId, userId)))
      .limit(1);
    return { reg: existing, created: false };
  });

  return Response.json({ item: result.reg }, { status: result.created ? 201 : 200 });
}
