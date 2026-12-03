import Link from "next/link";
import { auth } from "@/lib/auth";
import { getUserProgress } from "@/lib/elearning-queries";
import { ms } from "@/constants/ms";

// Kemajuan per kursus: topik selesai, skor kuiz terbaik, dan status lengkap.
export default async function KemajuanPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const progress = await getUserProgress(userId);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-el-navy">{ms.elearning.kemajuan.tajuk}</h1>

      {progress.length === 0 ? (
        <div className="rounded-lg border border-dashed border-el-line bg-white p-5 text-sm text-el-muted">
          <p>{ms.elearning.kemajuan.kosong}</p>
          <Link href="/latihan/modul" className="mt-2 inline-block font-semibold text-el-navy underline">
            {ms.elearning.ringkasan.tiadaModulTindakan}
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {progress.map((p) => {
            const pct = p.totalTopics === 0 ? 0 : Math.round((p.doneTopics / p.totalTopics) * 100);
            return (
              <li key={p.courseId} className="space-y-3 rounded-lg border border-el-line bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-el-ink">{p.title}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      p.completedAt ? "bg-el-navy-tint text-el-success" : "text-el-muted"
                    }`}
                  >
                    {p.completedAt ? ms.elearning.kemajuan.lengkap : ms.elearning.kemajuan.belumLengkap}
                  </span>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs text-el-muted">
                    <span>
                      {p.doneTopics}/{p.totalTopics} {ms.elearning.kemajuan.topikSelesai}
                    </span>
                    <span className="tabular-nums">{pct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-el-line">
                    <div className="h-full rounded-full bg-el-navy" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <p className="text-sm text-el-muted">
                  {ms.elearning.kemajuan.skorTerbaik}:{" "}
                  {p.quiz && p.quiz.bestScore !== null
                    ? `${p.quiz.bestScore}%${p.quiz.passed ? ` · ${ms.elearning.kuiz.lulus}` : ""}`
                    : ms.elearning.kemajuan.tiadaKuiz}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
