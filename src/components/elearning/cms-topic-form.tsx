"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ms } from "@/constants/ms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// Tambah topik baharu. Topik diterbitkan mesti ada video atau kandungan (disahkan di server).
export function CmsTopicForm({ courseId, nextOrder }: { courseId: string; nextOrder: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tajuk, setTajuk] = useState("");
  const [videoId, setVideoId] = useState("");
  const [kandungan, setKandungan] = useState("");
  const [status, setStatus] = useState<"draf" | "published">("draf");
  const [mesej, setMesej] = useState<{ jenis: "ok" | "ralat"; teks: string } | null>(null);

  async function simpan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMesej(null);
    const res = await fetch(`/api/courses/${courseId}/modules`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: tajuk,
        youtubeVideoId: videoId || undefined,
        kandungan: kandungan || undefined,
        orderIndex: nextOrder,
        status,
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setMesej({ jenis: "ralat", teks: body.error ?? ms.elearning.cms.ralat });
      return;
    }
    setTajuk("");
    setVideoId("");
    setKandungan("");
    setStatus("draf");
    setMesej({ jenis: "ok", teks: ms.elearning.cms.disimpan });
    startTransition(() => router.refresh());
  }

  return (
    <form onSubmit={simpan} className="space-y-4 rounded-lg border bg-card p-5">
      <h3 className="font-semibold">{ms.elearning.cms.tambahTopik}</h3>
      <div className="space-y-2">
        <Label htmlFor="topik-tajuk">{ms.elearning.cms.tajukTopik}</Label>
        <Input id="topik-tajuk" value={tajuk} onChange={(e) => setTajuk(e.target.value)} required maxLength={255} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="topik-video">{ms.elearning.cms.videoId}</Label>
        <Input id="topik-video" value={videoId} onChange={(e) => setVideoId(e.target.value)} maxLength={11} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="topik-kandungan">{ms.elearning.cms.kandungan}</Label>
        <Textarea id="topik-kandungan" value={kandungan} onChange={(e) => setKandungan(e.target.value)} rows={5} />
        <p className="text-xs text-muted-foreground">{ms.elearning.cms.kandunganBantuan}</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="topik-status">{ms.elearning.cms.status}</Label>
        <select
          id="topik-status"
          value={status}
          onChange={(e) => setStatus(e.target.value as "draf" | "published")}
          className="h-9 rounded-md border bg-background px-3 text-sm"
        >
          <option value="draf">{ms.elearning.cms.draf}</option>
          <option value="published">{ms.elearning.cms.terbit}</option>
        </select>
      </div>
      {mesej && (
        <p role="alert" className={`text-sm ${mesej.jenis === "ralat" ? "text-destructive" : "text-muted-foreground"}`}>
          {mesej.teks}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {ms.elearning.cms.simpan}
      </Button>
    </form>
  );
}
