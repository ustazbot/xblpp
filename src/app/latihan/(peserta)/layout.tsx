import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ms } from "@/constants/ms";
import { PesertaNav } from "@/components/elearning/peserta-nav";

// Shell peserta e-Learning (palet B). Navigasi: sidebar desktop, bar bawah mudah alih.
export default async function PesertaLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <div className="min-h-screen bg-el-bg text-el-ink">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-el-line bg-white px-4 md:px-8">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid h-8 w-8 place-items-center rounded-md bg-el-navy text-sm font-semibold text-white"
          >
            K
          </span>
          <span className="font-semibold text-el-navy">{ms.elearning.namaSistem}</span>
        </div>
        <span className="max-w-[50%] truncate text-sm text-el-muted">{session.user.name}</span>
      </header>
      <div className="mx-auto flex max-w-6xl">
        <PesertaNav />
        <main className="min-w-0 flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10">{children}</main>
      </div>
    </div>
  );
}
