import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { courses, quizzes } from "@/db/schema/latihan";
import { isUuid, loadActiveRegistration } from "@/lib/latihan-service";
import { ms } from "@/constants/ms";
import { QuizPlayer } from "@/components/elearning/quiz-player";

// Kuiz akhir. Penggredan & had cubaan dikuatkuasa di server (API), bukan di sini.
export default async function KuizPage({ params }: { params: { id: string } }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;
  if (!isUuid(params.id)) notFound();

  const [row] = await db
    .select({
      quizId: quizzes.id,
      kind: quizzes.kind,
      passingScore: quizzes.passingScore,
      courseId: courses.id,
      courseTitle: courses.title,
    })
    .from(quizzes)
    .innerJoin(courses, eq(courses.id, quizzes.courseId))
    .where(and(eq(quizzes.id, params.id), eq(courses.status, "published")))
    .limit(1);
  if (!row || row.kind !== "akhir" || row.passingScore === null) notFound();

  const reg = await loadActiveRegistration(db, userId, row.courseId);
  if (!reg) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-el-muted">{ms.elearning.modul.belumDidaftar}</p>
        <Link href={`/latihan/modul/${row.courseId}`} className="text-sm font-semibold text-el-navy underline">
          {ms.elearning.kuiz.kembali}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold text-el-navy">{ms.elearning.kuiz.tajuk}</h1>
      <QuizPlayer
        quizId={row.quizId}
        courseId={row.courseId}
        courseTitle={row.courseTitle}
        passingScore={row.passingScore}
      />
    </div>
  );
}
