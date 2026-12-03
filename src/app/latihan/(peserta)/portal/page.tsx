import Link from "next/link";
import { auth } from "@/lib/auth";
import { getUserProgress } from "@/lib/elearning-queries";
import { ms } from "@/constants/ms";

// Ringkasan peserta: sambung belajar, kiraan modul, dan kuiz yang belum lulus.
export default async function PortalPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const progress = await getUserProgress(userId);
  const lengkap = progress.filter((p) => p.completedAt).length;
  const sedang = progress.find((p) => !p.completedAt);
  const kuizTertangguh = progress.filter((p) => !p.completedAt && p.quiz && !p.quiz.passed);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-el-navy">{ms.elearning.ringkasan.tajuk}</h1>

      <div className="grid grid-cols-2 gap-3 md:max-w-md">
        <div className="rounded-lg border border-el-line bg-white p-4">
          <p className="text-2xl font-semibold tabular-nums text-el-navy">{progress.length}</p>
          <p className="text-xs text-el-muted">{ms.elearning.ringkasan.modulDidaftar}</p>
        </div>
        <div className="rounded-lg border border-el-line bg-white p-4">
          <p className="text-2xl font-semibold tabular-nums text-el-navy">{lengkap}</p>
          <p className="text-xs text-el-muted">{ms.elearning.ringkasan.modulLengkap}</p>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-el-muted">
          {ms.elearning.ringkasan.sambungBelajar}
        </h2>
        {sedang ? (
          <div className="flex flex-col gap-3 rounded-lg border border-el-line bg-white p-5 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="font-semibold text-el-ink">{sedang.title}</p>
              <p className="text-sm text-el-muted">
                {sedang.doneTopics}/{sedang.totalTopics} {ms.elearning.modul.topik}
              </p>
            </div>
            <Link
              href={`/latihan/modul/${sedang.courseId}`}
              className="inline-flex h-9 items-center justify-center rounded-md bg-el-navy px-4 text-sm font-medium text-white hover:bg-el-navy-700"
            >
              {ms.elearning.ringkasan.teruskan}
            </Link>
          </div>
        ) : progress.length === 0 ? (
          <div className="rounded-lg border border-dashed border-el-line bg-white p-5 text-sm text-el-muted">
            <p>{ms.elearning.ringkasan.tiadaModul}</p>
            <Link href="/latihan/modul" className="mt-2 inline-block font-semibold text-el-navy underline">
              {ms.elearning.ringkasan.tiadaModulTindakan}
            </Link>
          </div>
        ) : (
          <p className="text-sm text-el-muted">{ms.elearning.ringkasan.semuaLengkap}</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-el-muted">
          {ms.elearning.ringkasan.kuizTertangguh}
        </h2>
        {kuizTertangguh.length === 0 ? (
          <p className="text-sm text-el-muted">{ms.elearning.ringkasan.tiadaKuiz}</p>
        ) : (
          <ul className="space-y-2">
            {kuizTertangguh.map((p) =>
              p.quiz ? (
                <li key={p.quiz.id}>
                  <Link
                    href={`/latihan/kuiz/${p.quiz.id}`}
                    className="flex items-center justify-between rounded-lg border border-el-line bg-white p-4 text-sm hover:border-el-navy"
                  >
                    <span className="font-semibold text-el-ink">{p.title}</span>
                    <span className="text-el-muted">{ms.elearning.kuiz.tajuk}</span>
                  </Link>
                </li>
              ) : null,
            )}
          </ul>
        )}
      </section>
    </div>
  );
}
