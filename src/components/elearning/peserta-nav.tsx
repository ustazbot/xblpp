"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Home, TrendingUp, UserRound } from "lucide-react";
import { ms } from "@/constants/ms";

const ITEMS = [
  { href: "/latihan/portal", label: ms.elearning.navRingkasan, Icon: Home },
  { href: "/latihan/modul", label: ms.elearning.navModul, Icon: BookOpen },
  { href: "/latihan/kemajuan", label: ms.elearning.navKemajuan, Icon: TrendingUp },
  { href: "/latihan/profil", label: ms.elearning.navProfil, Icon: UserRound },
] as const;

export function PesertaNav() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-el-line bg-white md:hidden"
      >
        {ITEMS.map(({ href, label, Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-1 py-2 text-xs ${
                active ? "font-semibold text-el-navy" : "text-el-muted"
              }`}
            >
              <Icon size={20} aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </nav>

      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-el-navy text-white md:flex">
        <div className="flex items-center gap-3 px-6 pb-6 pt-7">
          <span
            aria-hidden="true"
            className="grid h-11 w-11 place-items-center rounded-lg bg-el-red text-lg font-bold text-white"
          >
            K
          </span>
          <div className="leading-tight">
            <p className="text-lg font-bold tracking-wide">{ms.elearning.shell.brandAtas}</p>
            <p className="text-xs text-white/70">{ms.elearning.shell.brandBawah}</p>
          </div>
        </div>

        <nav aria-label="Navigasi utama" className="flex flex-col gap-1 px-3">
          {ITEMS.map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
                  active ? "bg-white/15 font-semibold text-white" : "text-white/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-2 border-t border-white/15 px-6 py-5 text-xs text-white/70">
          <span className="inline-block rounded border border-white/30 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white/90">
            {ms.elearning.shell.versi}
          </span>
          <p className="leading-relaxed">{ms.elearning.shell.pasukan}</p>
        </div>
      </aside>
    </>
  );
}
