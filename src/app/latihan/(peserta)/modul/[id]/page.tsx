import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { courseModules, courses, moduleProgress, quizzes, registrations } from "@/db/schema/latihan";
import { isUuid, loadActiveRegistration } from "@/lib/latihan-service";
import { ms } from "@/constants/ms";
import { RegisterButton } from "@/components/elearning/register-button";
import { CompleteButton } from "@/components/elearning/complete-button";

// Halaman modul (kursus) + topik. Kandungan hanya untuk peserta yang diluluskan.
export default async function ModulKursusPage({ params }: { params: { id: string } }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;
  if (!isUuid(params.id)) notFound();

  const [course] = await db
    .select({ id: courses.id, title: courses.title, description: courses.description })
    .from(courses)
    .where(
      and(eq(courses.id, params.id), eq(courses.status, "published"), isNull(courses.deletedAt)),
    )
    .limit(1);
  if (!course) notFound();

  const reg = await loadActiveRegistration(db, userId, course.id);
  if (!reg) {
    const [any] = await db
      .select({ status: registrations.status })
      .from(registrations)
      .where(and(eq(registrations.courseId, course.id), eq(registrations.userId, userId)))
      .limit(1);
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold text-el-navy">{course.title}</h1>
        {course.description && <p className="text-sm text-el-muted">{course.description}</p>}
        <div className="rounded-lg border border-dashed border-el-line bg-white p-5 text-sm text-el-muted">
          {any ? ms.elearning.modul.menunggu : ms.elearning.modul.belumDidaftar}
          {!any && (
            <div className="mt-3">
              <RegisterButton courseId={course.id} />
            </div>
          )}
        </div>
      </div>
    );
  }

  const topics = await db
    .select({
      id: courseModules.id,
      title: courseModules.title,
      youtubeVideoId: courseModules.youtubeVideoId,
      kandungan: courseModules.kandungan,
    })
    .from(courseModules)
    .where(and(eq(courseModules.courseId, course.id), eq(courseModules.status, "published")))
    .orderBy(asc(courseModules.orderIndex), asc(courseModules.title));

  const topicIds = topics.map((t) => t.id);
  const doneRows =
    topicIds.length === 0
      ? []
      : await db
          .select({ moduleId: moduleProgress.moduleId })
          .from(moduleProgress)
          .where(
            and(eq(moduleProgress.userId, userId), inArray(moduleProgress.moduleId, topicIds)),
          );
  const doneSet = new Set(doneRows.map((d) => d.moduleId));
  const semuaSelesai = topics.length > 0 && topics.every((t) => doneSet.has(t.id));

  const [quiz] = await db
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(and(eq(quizzes.courseId, course.id), eq(quizzes.kind, "akhir")))
    .limit(1);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-el-navy">{course.title}</h1>
        {course.description && <p className="text-sm text-el-muted">{course.description}</p>}
      </header>

      {topics.length === 0 ? (
        <p className="text-sm text-el-muted">{ms.elearning.modul.tiadaTopik}</p>
      ) : (
        topics.map((t, idx) => {
          const selesai = doneSet.has(t.id);
          return (
            <section key={t.id} className="rounded-lg border border-el-line bg-white p-5">
              <header className="flex items-center justify-between gap-3">
                <h2 className="font-semibold text-el-navy">
                  {idx + 1}. {t.title}
                </h2>
                {selesai && (
                  <span className="rounded-full bg-el-navy-tint px-2 py-0.5 text-xs font-semibold text-el-success">
                    {ms.elearning.modul.selesai}
                  </span>
                )}
              </header>

              {t.youtubeVideoId && (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-el-muted">
                    {ms.elearning.modul.video}
                  </p>
                  <div className="aspect-video w-full overflow-hidden rounded-md bg-el-ink">
                    <iframe
                      title={t.title}
                      src={`https://www.youtube-nocookie.com/embed/${t.youtubeVideoId}`}
                      className="h-full w-full"
                      allow="encrypted-media; picture-in-picture"
                      allowFullScreen
                      loading="lazy"
                    />
                  </div>
                </div>
              )}

              {t.kandungan && (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-el-muted">
                    {ms.elearning.modul.nota}
                  </p>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-el-ink">{t.kandungan}</p>
                </div>
              )}

              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-el-muted">
                  {ms.elearning.modul.bahanBacaan}
                </p>
                <p className="text-sm text-el-muted">{ms.elearning.modul.bahanBelumSedia}</p>
              </div>

              {!selesai && (
                <div className="mt-5">
                  <CompleteButton moduleId={t.id} />
                </div>
              )}
            </section>
          );
        })
      )}

      {quiz &&
        (semuaSelesai ? (
          <Link
            href={`/latihan/kuiz/${quiz.id}`}
            className="inline-flex h-10 items-center rounded-md bg-el-red px-5 text-sm font-medium text-white hover:bg-el-red/90"
          >
            {ms.elearning.modul.jawabKuiz}
          </Link>
        ) : (
          <div className="rounded-lg border border-dashed border-el-line bg-el-navy-tint/40 p-5 text-sm text-el-muted">
            {ms.elearning.modul.kuizTerkunci}
          </div>
        ))}
    </div>
  );
}
