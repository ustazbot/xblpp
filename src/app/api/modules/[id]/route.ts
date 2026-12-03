import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/db";
import { courseModules, courses } from "@/db/schema/latihan";
import { logAudit } from "@/lib/audit";
import { createModuleSchema } from "@/lib/validators/latihan";
import { isUuid } from "@/lib/latihan-service";
import { z } from "zod";

// Kemas kini topik (CMS). Medan dihantar sebahagian; nilai "" bermaksud kosongkan.
const patchSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    youtubeVideoId: z.string().trim().optional(),
    kandungan: z.string().trim().max(50000).optional(),
    orderIndex: z.number().int().min(0).max(10000).optional(),
    status: z.enum(["draf", "published"]).optional(),
  })
  .strict();

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Tiada sesi log masuk." }, { status: 401 });
  }
  if (!isUuid(params.id)) {
    return Response.json({ error: "Topik tidak dijumpai." }, { status: 404 });
  }

  const [row] = await db
    .select({ mod: courseModules, negeriId: courses.negeriId })
    .from(courseModules)
    .innerJoin(courses, eq(courses.id, courseModules.courseId))
    .where(eq(courseModules.id, params.id))
    .limit(1);
  if (!row) {
    return Response.json({ error: "Topik tidak dijumpai." }, { status: 404 });
  }

  const allowed = await can(session.user, "update", "module", {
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
  const patch = patchSchema.safeParse(json);
  if (!patch.success) {
    return Response.json({ error: patch.error.issues[0]?.message ?? "Data tidak sah." }, { status: 400 });
  }

  const cur = row.mod;
  const pick = (v: string | undefined, fallback: string | null) =>
    v === undefined ? (fallback ?? undefined) : v === "" ? undefined : v;
  const merged = {
    title: patch.data.title ?? cur.title,
    youtubeVideoId: pick(patch.data.youtubeVideoId, cur.youtubeVideoId),
    kandungan: pick(patch.data.kandungan, cur.kandungan),
    orderIndex: patch.data.orderIndex ?? cur.orderIndex,
    status: patch.data.status ?? cur.status,
  };
  const valid = createModuleSchema.safeParse(merged);
  if (!valid.success) {
    return Response.json({ error: valid.error.issues[0]?.message ?? "Data tidak sah." }, { status: 400 });
  }

  const data = valid.data;
  const actorId = session.user.id;
  const updated = await db.transaction(async (tx) => {
    const [next] = await tx
      .update(courseModules)
      .set({
        title: data.title,
        youtubeVideoId: data.youtubeVideoId ?? null,
        kandungan: data.kandungan || null,
        orderIndex: data.orderIndex,
        status: data.status,
      })
      .where(eq(courseModules.id, cur.id))
      .returning();
    await logAudit(
      {
        userId: actorId,
        action: "module.update",
        entityType: "course_module",
        entityId: cur.id,
        before: { title: cur.title, status: cur.status, orderIndex: cur.orderIndex },
        after: { title: next.title, status: next.status, orderIndex: next.orderIndex },
      },
      tx,
    );
    return next;
  });

  return Response.json({ item: updated });
}
