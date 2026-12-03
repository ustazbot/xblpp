"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ms } from "@/constants/ms";
import { Button } from "@/components/ui/button";

// Baris topik dalam CMS: papar tajuk dan tukar status terbit/draf melalui API.
export function CmsModuleRow({
  moduleId,
  title,
  status,
  disabled,
}: {
  moduleId: string;
  title: string;
  status: "draf" | "published";
  disabled: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const seterusnya = status === "published" ? "draf" : "published";

  async function tukar() {
    setError(null);
    const res = await fetch(`/api/modules/${moduleId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: seterusnya }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? ms.elearning.cms.ralat);
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">
          {status === "published" ? ms.elearning.cms.terbit : ms.elearning.cms.draf}
        </p>
        {error && (
          <p role="alert" className="mt-1 text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
      <Button variant="outline" size="sm" onClick={tukar} disabled={disabled || pending}>
        {ms.elearning.cms.tukarStatus}
      </Button>
    </li>
  );
}
