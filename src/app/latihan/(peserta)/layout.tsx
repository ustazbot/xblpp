import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { switcherLinksFor } from "@/lib/host";
import { hasAdminLandingRole } from "@/lib/rbac";
import { ms } from "@/constants/ms";
import { PesertaNav } from "@/components/elearning/peserta-nav";

// Shell peserta e-Learning (ikut lampiran rujukan KEMAS e-Learning Melaka).
// Desktop: sidebar navy gelap di kiri. Mudah alih: bar navigasi bawah.
// Pautan ke dashboard admin hanya untuk peranan admin/PIC/Pengarah.
export default async function PesertaLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const nama = session.user.name ?? "";
  const inisial = nama.trim().charAt(0).toUpperCase() || "?";
  const adaAkesAdmin = hasAdminLandingRole(session.user.roles);
  const pautanAdmin = switcherLinksFor(headers().get("host") ?? "").aset;

  return (
    <div className="flex min-h-screen bg-el-bg text-el-ink">
      <PesertaNav />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-el-line bg-white px-4 md:px-8">
          <div className="flex items-center gap-3 md:hidden">
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-md bg-el-red text-sm font-semibold text-white"
            >
              K
            </span>
            <span className="font-semibold text-el-navy">{ms.elearning.namaSistem}</span>
          </div>
          <span className="hidden text-sm text-el-muted md:inline">{ms.elearning.shell.ekosistem}</span>
          <div className="flex items-center gap-3">
            {adaAkesAdmin && (
              <Link
                href={pautanAdmin}
                className="rounded-md border border-el-line px-3 py-1.5 text-xs font-semibold text-el-navy hover:bg-el-bg"
              >
                {ms.elearning.shell.dashboardAdmin}
              </Link>
            )}
            <span className="hidden rounded-full bg-el-red-tint px-3 py-1 text-xs font-semibold text-el-red sm:inline">
              {ms.elearning.shell.badgeKendiri}
            </span>
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-full bg-el-navy text-sm font-semibold text-white"
            >
              {inisial}
            </span>
            <span className="hidden max-w-[12rem] truncate text-sm text-el-muted sm:inline">{nama}</span>
          </div>
        </header>
        <main className="min-w-0 flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10">{children}</main>
      </div>
    </div>
  );
}
