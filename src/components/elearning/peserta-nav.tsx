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
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-el-line bg-white md:hidden"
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
      <aside className="hidden w-56 shrink-0 border-r border-el-line bg-white md:block">
        <nav aria-label="Navigasi utama" className="sticky top-14 flex flex-col gap-1 p-4">
          {ITEMS.map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm ${
                  active
                    ? "bg-el-navy-tint font-semibold text-el-navy"
                    : "text-el-muted hover:bg-el-bg hover:text-el-ink"
                }`}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
