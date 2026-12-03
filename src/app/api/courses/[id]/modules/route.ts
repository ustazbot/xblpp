import { NextRequest } from "next/server";
import { and, asc, count, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/db";
import { courseModules } from "@/db/schema/latihan";
import { logAudit } from "@/lib/audit";
import { loadActiveRegistration, loadCourse } from "@/lib/latihan-service";
import { createModuleSchema, paginationSchema } from "@/lib/validators/latihan";

type Params = { params: { id: string } };

// Staff (boleh update modul) nampak semua topik termasuk draf.
// Peserta hanya nampak topik published, dan hanya jika berdaftar & diluluskan.
export async function GET(request: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Tiada sesi log masuk." }, { status: 401 });
  }

  const course = await loadCourse(params.id);
  if (!course) {
    return Response.json({ error: "Kursus tidak dijumpai." }, { status: 404 });
  }

  const scope = { negeriId: course.negeriId ?? undefined };
  const isStaff = await can(session.user, "update", "module", scope);
  if (!isStaff) {
    const canRead = await can(session.user, "read", "module", scope);
    const reg = canRead ? await loadActiveRegistration(db, session.user.id, course.id) : null;
    if (!reg) {
      return Response.json({ error: "Tiada akses." }, { status: 403 });
    }
  }

  const parsed = paginationSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Parameter tidak sah." },
      { status: 400 },
    );
  }
  const { page, limit } = parsed.data;

  const where = isStaff
    ? eq(courseModules.courseId, course.id)
    : and(eq(courseModules.courseId, course.id), eq(courseModules.status, "published"));

  const [totalRow] = await db.select({ total: count() }).from(courseModules).where(where);
  const items = await db
    .select({
      id: courseModules.id,
      title: courseModules.title,
      status: courseModules.status,
      orderIndex: courseModules.orderIndex,
      youtubeVideoId: courseModules.youtubeVideoId,
      kandungan: courseModules.kandungan,
      fileNama: courseModules.fileNama,
    })
    .from(courseModules)
    .where(where)
    .orderBy(asc(courseModules.orderIndex), asc(courseModules.title))
    .limit(limit)
    .offset((page - 1) * limit);

  return Response.json({ items, page, limit, total: Number(totalRow?.total ?? 0) });
}

export async function POST(request: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Tiada sesi log masuk." }, { status: 401 });
  }

  const course = await loadCourse(params.id);
  if (!course) {
    return Response.json({ error: "Kursus tidak dijumpai." }, { status: 404 });
  }

  const allowed = await can(session.user, "create", "module", {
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
  const parsed = createModuleSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak sah." },
      { status: 400 },
    );
  }
  const data = parsed.data;
  const actorId = session.user.id;

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(courseModules)
      .values({
        courseId: course.id,
        title: data.title,
        youtubeVideoId: data.youtubeVideoId ?? null,
        kandungan: data.kandungan || null,
        orderIndex: data.orderIndex,
        status: data.status,
      })
      .returning();
    await logAudit(
      {
        userId: actorId,
        action: "module.create",
        entityType: "course_module",
        entityId: row.id,
        after: { courseId: course.id, title: row.title, status: row.status },
      },
      tx,
    );
    return row;
  });

  return Response.json({ item: created }, { status: 201 });
}
