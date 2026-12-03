import Link from "next/link";
import { redirect } from "next/navigation";
import { asc, count, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/db";
import { courses } from "@/db/schema/latihan";
import { ms } from "@/constants/ms";

const LIMIT = 20;

// Senarai modul (kursus) untuk CMS e-Learning. Pagination wajib.
export default async function CmsSenaraiPage({ searchParams }: { searchParams: { page?: string } }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await can(session.user, "read", "course"))) redirect("/");

  const parsed = Number(searchParams.page ?? "1");
  const page = Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;

  const where = isNull(courses.deletedAt);
  const [totalRow] = await db.select({ total: count() }).from(courses).where(where);
  const rows = await db
    .select({ id: courses.id, courseCode: courses.courseCode, title: courses.title, status: courses.status })
    .from(courses)
    .where(where)
    .orderBy(asc(courses.courseCode))
    .limit(LIMIT)
    .offset((page - 1) * LIMIT);
  const total = Number(totalRow?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">{ms.elearning.cms.tajuk}</h1>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{ms.elearning.cms.kosong}</p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{r.courseCode}</p>
                <p className="font-medium">{r.title}</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-xs text-muted-foreground">
                  {r.status === "published" ? ms.elearning.cms.terbit : ms.elearning.cms.draf}
                </span>
                <Link href={`/latihan/cms/${r.id}`} className="text-sm font-semibold underline">
                  {ms.elearning.cms.urus}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      {totalPages > 1 && (
        <nav aria-label={ms.elearning.modul.halaman} className="flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={`/latihan/cms?page=${page - 1}`} className="underline">
              {ms.elearning.modul.sebelum}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground">
            {ms.elearning.modul.halaman} {page} / {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={`/latihan/cms?page=${page + 1}`} className="underline">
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
