"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ms } from "@/constants/ms";
import { Button } from "@/components/ui/button";

// Daftar sendiri melalui API. Selepas berjaya, muat semula data server.
export function RegisterButton({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function daftar() {
    setError(null);
    const res = await fetch(`/api/courses/${courseId}/register`, { method: "POST" });
    if (!res.ok) {
      setError(ms.elearning.modul.ralat);
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button onClick={daftar} disabled={pending}>
        {ms.elearning.modul.daftar}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-el-red">
          {error}
        </p>
      )}
    </div>
  );
}
