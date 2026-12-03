import Link from "next/link";
import { auth } from "@/lib/auth";
import { listPublishedCourses } from "@/lib/elearning-queries";
import { ms } from "@/constants/ms";
import { RegisterButton } from "@/components/elearning/register-button";

const LIMIT = 12;

// Katalog Modul: kursus yang diterbitkan, dengan status pendaftaran pengguna. Pagination wajib.
export default async function KatalogModulPage({ searchParams }: { searchParams: { page?: string } }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const parsed = Number(searchParams.page ?? "1");
  const page = Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
  const { items, total } = await listPublishedCourses(userId, page, LIMIT);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-el-navy">{ms.elearning.modul.tajuk}</h1>

      {items.length === 0 ? (
        <p className="text-sm text-el-muted">{ms.elearning.modul.kosong}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {items.map((c) => (
            <li key={c.id} className="flex flex-col gap-3 rounded-lg border border-el-line bg-white p-5">
              <div>
                <p className="text-xs uppercase tracking-wide text-el-muted">{c.courseCode}</p>
                <p className="mt-1 font-semibold text-el-ink">{c.title}</p>
                {c.description && <p className="mt-2 text-sm text-el-muted">{c.description}</p>}
              </div>
              <div className="mt-auto">
                {c.regStatus === "diluluskan" ? (
                  <Link
                    href={`/latihan/modul/${c.id}`}
                    className="inline-flex h-9 items-center rounded-md bg-el-navy px-4 text-sm font-medium text-white hover:bg-el-navy-700"
                  >
                    {ms.elearning.modul.buka}
                  </Link>
                ) : c.regStatus ? (
                  <p className="text-sm text-el-muted">{ms.elearning.modul.menunggu}</p>
                ) : (
                  <RegisterButton courseId={c.id} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <nav aria-label={ms.elearning.modul.halaman} className="flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={`/latihan/modul?page=${page - 1}`} className="font-semibold text-el-navy underline">
              {ms.elearning.modul.sebelum}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-el-muted">
            {ms.elearning.modul.halaman} {page} / {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={`/latihan/modul?page=${page + 1}`} className="font-semibold text-el-navy underline">
              {ms.elearning.modul.seterusnya}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
