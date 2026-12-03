import { notFound, redirect } from "next/navigation";
import { and, asc, eq, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/db";
import { courseModules, courses, quizzes } from "@/db/schema/latihan";
import { isQuizEditable, isUuid } from "@/lib/latihan-service";
import { ms } from "@/constants/ms";
import { CmsTopicForm } from "@/components/elearning/cms-topic-form";
import { CmsModuleRow } from "@/components/elearning/cms-module-row";
import { CmsQuizForm, type CmsQuizInitial } from "@/components/elearning/cms-quiz-form";

// Urus satu modul: topik (terbit/draf) dan kuiz akhir MCQ.
export default async function CmsKursusPage({ params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!isUuid(params.id)) notFound();

  const [course] = await db
    .select({ id: courses.id, courseCode: courses.courseCode, title: courses.title, status: courses.status, negeriId: courses.negeriId })
    .from(courses)
    .where(and(eq(courses.id, params.id), isNull(courses.deletedAt)))
    .limit(1);
  if (!course) notFound();
  if (!(await can(session.user, "read", "course", { negeriId: course.negeriId ?? undefined }))) {
    redirect("/");
  }
  const bolehUrus = await can(session.user, "update", "module", { negeriId: course.negeriId ?? undefined });

  const topics = await db
    .select({
      id: courseModules.id,
      title: courseModules.title,
      status: courseModules.status,
      youtubeVideoId: courseModules.youtubeVideoId,
      kandungan: courseModules.kandungan,
      orderIndex: courseModules.orderIndex,
    })
    .from(courseModules)
    .where(eq(courseModules.courseId, course.id))
    .orderBy(asc(courseModules.orderIndex), asc(courseModules.title));

  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(and(eq(quizzes.courseId, course.id), eq(quizzes.kind, "akhir")))
    .limit(1);

  let kuizAwal: CmsQuizInitial | null = null;
  let kuizBoleh = false;
  if (quiz) {
    kuizBoleh = await isQuizEditable(db, quiz.id);
    kuizAwal = {
      id: quiz.id,
      passingScore: quiz.passingScore ?? 70,
      attemptsAllowed: quiz.attemptsAllowed,
      questions: (quiz.questions as CmsQuizInitial["questions"]) ?? [],
    };
  }

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{course.courseCode}</p>
        <h1 className="text-xl font-semibold">{course.title}</h1>
        <p className="text-sm text-muted-foreground">
          {course.status === "published" ? ms.elearning.cms.terbit : ms.elearning.cms.draf}
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {ms.elearning.cms.topik}
        </h2>
        {topics.length === 0 ? (
          <p className="text-sm text-muted-foreground">{ms.elearning.cms.kosong}</p>
        ) : (
          <ul className="space-y-3">
            {topics.map((t) => (
              <CmsModuleRow
                key={t.id}
                moduleId={t.id}
                title={t.title}
                status={t.status}
                disabled={!bolehUrus}
              />
            ))}
          </ul>
        )}
        {bolehUrus && <CmsTopicForm courseId={course.id} nextOrder={topics.length + 1} />}
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {ms.elearning.cms.kuiz}
        </h2>
        <CmsQuizForm
          courseId={course.id}
          initial={kuizAwal}
          editable={kuizBoleh}
          disabled={!bolehUrus}
        />
      </section>
    </div>
  );
}
