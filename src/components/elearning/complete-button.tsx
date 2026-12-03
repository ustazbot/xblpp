"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ms } from "@/constants/ms";
import { Button } from "@/components/ui/button";

// Tandakan topik selesai. Idempotent di server; butang dinyahaktifkan semasa menunggu.
export function CompleteButton({ moduleId }: { moduleId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function tandai() {
    setError(null);
    const res = await fetch(`/api/modules/${moduleId}/complete`, { method: "POST" });
    if (!res.ok) {
      setError(ms.elearning.modul.ralat);
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="outline" onClick={tandai} disabled={pending}>
        {ms.elearning.modul.tandaSelesai}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-el-red">
          {error}
        </p>
      )}
    </div>
  );
}
