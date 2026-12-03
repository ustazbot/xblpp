import Link from "next/link";
import { auth } from "@/lib/auth";
import { getUserProgress, listPublishedCourses } from "@/lib/elearning-queries";
import { ms } from "@/constants/ms";

const LIMIT = 12;

// Tahap diambil dari hujung kod kursus (contoh: AI-ASAS → Asas). Null jika tak dikenali.
function tahapDari(code: string): string | null {
  const hujung = code.split("-").slice(1).join("-").toUpperCase();
  if (hujung === "ASAS") return ms.elearning.ringkasan.tahapAsas;
  if (hujung === "PERTENGAHAN") return ms.elearning.ringkasan.tahapPertengahan;
  if (hujung === "LANJUTAN") return ms.elearning.ringkasan.tahapLanjutan;
  return null;
}

// Ringkasan peserta (ikut lampiran rujukan): hero, kiraan sebenar, laluan kursus, dan kuiz tertangguh.
export default async function PortalPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const [{ items: katalog, total }, progress] = await Promise.all([
    listPublishedCourses(userId, 1, LIMIT),
    getUserProgress(userId),
  ]);

  const progressByCourse = new Map(progress.map((p) => [p.courseId, p]));
  const dimulakan = progress.filter((p) => p.doneTopics > 0).length;
  const selesai = progress.filter((p) => p.completedAt).length;
  const berkuiz = progress.filter((p) => p.quiz);
  const kuizLulus = berkuiz.filter((p) => p.quiz?.passed).length;
  const sedang = progress.find((p) => !p.completedAt);
  const kuizTertangguh = progress.filter((p) => !p.completedAt && p.quiz && !p.quiz.passed);

  const kiraan = [
    { nilai: String(total), label: ms.elearning.ringkasan.modulTersedia },
    { nilai: String(dimulakan), label: ms.elearning.ringkasan.modulDimulakan },
    { nilai: String(selesai), label: ms.elearning.ringkasan.aliranSelesai },
    { nilai: `${kuizLulus}/${berkuiz.length}`, label: ms.elearning.ringkasan.kuizLulus },
  ];

  return (
    <div className="space-y-8">
      <section className="grid gap-6 rounded-2xl bg-el-navy p-6 text-white md:grid-cols-[1.4fr_1fr] md:p-10">
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-el-red-tint">
            {ms.elearning.ringkasan.eyebrow}
          </p>
          <h1 className="text-3xl font-bold leading-tight md:text-4xl">
            {ms.elearning.ringkasan.heroTajuk1}
            <br />
            <span className="text-white/90">{ms.elearning.ringkasan.heroTajuk2}</span>
          </h1>
          <p className="max-w-prose text-sm text-white/75 md:text-base">{ms.elearning.ringkasan.heroBadan}</p>
          <Link
            href="/latihan/modul"
            className="inline-flex h-11 items-center rounded-md bg-el-red px-5 text-sm font-semibold text-white hover:opacity-90"
          >
            {ms.elearning.ringkasan.heroCta}
          </Link>
        </div>

        <div aria-hidden="true" className="hidden rounded-xl border border-white/15 bg-white/5 p-5 md:block">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
            {ms.elearning.ringkasan.tanggaTajuk}
          </p>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-lg bg-white px-4 py-3 text-el-navy">
              <span className="text-lg font-bold">{ms.elearning.ringkasan.tanggaAi}</span>
              <span className="text-sm">{ms.elearning.ringkasan.tanggaAsasPertengahan}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-white px-4 py-3 text-el-navy">
              <span className="text-lg font-bold">{ms.elearning.ringkasan.tanggaOffice}</span>
              <span className="text-sm">{ms.elearning.ringkasan.tanggaAsasLanjutan}</span>
            </div>
          </div>
          <p className="mt-4 text-xs text-white/60">{ms.elearning.ringkasan.tanggaSubtajuk}</p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {kiraan.map((k) => (
          <div key={k.label} className="rounded-xl border border-el-line bg-white p-4">
            <p className="text-2xl font-bold tabular-nums text-el-navy">{k.nilai}</p>
            <p className="mt-1 text-xs text-el-muted">{k.label}</p>
          </div>
        ))}
      </div>

      {sedang && (
        <section className="flex flex-col gap-3 rounded-xl border border-el-line bg-white p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-el-muted">
              {ms.elearning.ringkasan.sambungBelajar}
            </p>
            <p className="mt-1 font-semibold text-el-ink">{sedang.title}</p>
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
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-el-muted">
            {ms.elearning.ringkasan.laluanTajuk}
          </h2>
          <Link href="/latihan/modul" className="text-sm font-semibold text-el-navy underline">
            {ms.elearning.ringkasan.lihatKatalog}
          </Link>
        </div>

        {katalog.length === 0 ? (
          <p className="text-sm text-el-muted">{ms.elearning.ringkasan.kosongKatalog}</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {katalog.map((c) => {
              const p = progressByCourse.get(c.id);
              const didaftar = c.regStatus === "diluluskan";
              const pct = p && p.totalTopics > 0 ? Math.round((p.doneTopics / p.totalTopics) * 100) : 0;
              const ai = c.courseCode.toUpperCase().startsWith("AI");
              const tahap = tahapDari(c.courseCode);
              return (
                <li key={c.id} className="flex flex-col gap-4 rounded-xl border border-el-line bg-white p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span
                      aria-hidden="true"
                      className={`grid h-12 w-12 place-items-center rounded-lg text-sm font-bold ${
                        ai ? "bg-el-red-tint text-el-red" : "bg-el-navy-tint text-el-navy"
                      }`}
                    >
                      {ai ? "AI" : "MO"}
                    </span>
                    {tahap && (
                      <span className="rounded-full border border-el-line px-3 py-1 text-xs font-semibold text-el-navy">
                        {tahap}
                      </span>
                    )}
                  </div>

                  <div>
                    <p className="text-xs uppercase tracking-wide text-el-muted">{c.courseCode}</p>
                    <h3 className="mt-1 font-semibold text-el-ink">{c.title}</h3>
                    {c.description && <p className="mt-2 text-sm text-el-muted">{c.description}</p>}
                  </div>

                  <div className="mt-auto space-y-3">
                    {didaftar && p && (
                      <>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-el-line">
                          <div className="h-full bg-el-navy" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-xs text-el-muted">
                          {p.doneTopics}/{p.totalTopics} {ms.elearning.modul.topik} · {pct}%{" "}
                          {ms.elearning.ringkasan.selesaiPeratus}
                        </p>
                      </>
                    )}
                    <Link
                      href={didaftar ? `/latihan/modul/${c.id}` : "/latihan/modul"}
                      className="inline-flex h-9 items-center rounded-md bg-el-navy px-4 text-sm font-medium text-white hover:bg-el-navy-700"
                    >
                      {didaftar ? ms.elearning.ringkasan.lihatModul : ms.elearning.ringkasan.daftarKatalog}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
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
                    className="flex items-center justify-between rounded-xl border border-el-line bg-white p-4 text-sm hover:border-el-navy"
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
