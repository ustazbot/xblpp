import { z } from "zod";

// Soalan kuiz disimpan dalam quizzes.questions (jsonb). Jawapan betul hanya di server.
export const questionSchema = z
  .object({
    id: z.string().min(1).max(64),
    teks: z.string().trim().min(1).max(2000),
    pilihan: z
      .array(z.object({ id: z.string().min(1).max(64), teks: z.string().trim().min(1).max(500) }))
      .min(2)
      .max(10),
    jawapanBetul: z.string().min(1).max(64),
  })
  .refine((q) => q.pilihan.some((p) => p.id === q.jawapanBetul), {
    message: "jawapanBetul mesti salah satu id pilihan",
    path: ["jawapanBetul"],
  });

export const questionsSchema = z.array(questionSchema).min(1).max(100);

export type QuizQuestion = z.infer<typeof questionSchema>;

export const createModuleSchema = z
  .object({
    title: z.string().trim().min(1, "Tajuk topik wajib diisi").max(255),
    youtubeVideoId: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{11}$/, "ID video YouTube tidak sah")
      .optional(),
    kandungan: z.string().trim().max(50000).optional(),
    orderIndex: z.number().int().min(0).max(10000).default(0),
    status: z.enum(["draf", "published"]).default("draf"),
  })
  .refine((m) => m.status === "draf" || !!m.youtubeVideoId || !!m.kandungan, {
    message: "Topik yang diterbitkan mesti ada video atau kandungan",
    path: ["status"],
  });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const answersBodySchema = z.object({
  answers: z.record(z.string().min(1).max(64), z.string().min(1).max(64)),
});

export const quizBodySchema = z
  .object({
    passingScore: z.number().int().min(0).max(100),
    attemptsAllowed: z.number().int().min(1).max(10),
    questions: questionsSchema,
  })
  .refine((b) => new Set(b.questions.map((q) => q.id)).size === b.questions.length, {
    message: "ID soalan mesti unik",
    path: ["questions"],
  });

export const quizPatchSchema = z
  .object({
    passingScore: z.number().int().min(0).max(100).optional(),
    attemptsAllowed: z.number().int().min(1).max(10).optional(),
    questions: questionsSchema.optional(),
  })
  .refine((b) => !b.questions || new Set(b.questions.map((q) => q.id)).size === b.questions.length, {
    message: "ID soalan mesti unik",
    path: ["questions"],
  });
