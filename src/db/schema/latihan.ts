import {
  uuid,
  varchar,
  text,
  integer,
  jsonb,
  timestamp,
  time,
  date,
  boolean,
  unique,
  check,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { uuidv7 } from "uuidv7";
import { negeri, users } from "./core";
import { facilities } from "./aset";
import {
  latihan,
  deliveryModeEnum,
  courseStatusEnum,
  livePlatformEnum,
  moduleStatusEnum,
  registrationStatusEnum,
  quizKindEnum,
  quizAttemptStatusEnum,
} from "./enums";

// Sistem 2 — Pengurusan Latihan. Skop Langkah 8 (Fasa 0): course_categories +
// courses + course_sessions (minimum untuk kaitkan sesi fizikal ke facility)
// sahaja, cukup untuk seed 5 kursus contoh. registrations, waiting_list,
// attendance, trainers, quizzes ditangguh ke Fasa 1b/1c ikut roadmap asal —
// rujuk xBLPP-Struktur-Repo-Schema.md Seksyen 2.3.
//
// search_vector ditangguh ke Fasa 1a/1b bersama fungsi carian sebenar.

export const courseCategories = latihan.table("course_categories", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => uuidv7()),
  nama: varchar("nama", { length: 150 }).notNull(),
});

export const courses = latihan.table("courses", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => uuidv7()),
  courseCode: varchar("course_code", { length: 30 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  categoryId: uuid("category_id").references(() => courseCategories.id),
  description: text("description"),
  durationHours: integer("duration_hours").notNull(),
  maxParticipants: integer("max_participants").notNull(),
  minAttendancePct: integer("min_attendance_pct").notNull().default(80),
  targetCriteria: jsonb("target_criteria"),
  cpdPoints: integer("cpd_points").notNull().default(0),
  status: courseStatusEnum("status").notNull().default("draft"),
  // null = nasional (bukan terhad satu negeri)
  negeriId: uuid("negeri_id").references(() => negeri.id),
  deliveryMode: deliveryModeEnum("delivery_mode").notNull(),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const courseSessions = latihan.table("course_sessions", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => uuidv7()),
  courseId: uuid("course_id")
    .notNull()
    .references(() => courses.id),
  tarikh: date("tarikh").notNull(),
  masaMula: time("masa_mula"),
  masaTamat: time("masa_tamat"),
  // FK rentas schema (latihan → aset) DIBENARKAN — rujuk Seksyen 2 doc struktur.
  facilityId: uuid("facility_id").references(() => facilities.id),
  deliveryMode: deliveryModeEnum("delivery_mode").notNull(),
  livePlatform: livePlatformEnum("live_platform"),
  liveUrl: text("live_url"),
  recordingUrl: text("recording_url"),
  qrSecret: varchar("qr_secret", { length: 64 }),
});

// Kursus online_rakaman — modul video YouTube (PRD v3.1 §8.3).
// Topik dalam modul kendiri (label UI "Topik"; nama kod kekal course_modules).
// Satu topik boleh gabung video, ebook (PDF di R2) dan nota — CHECK di bawah
// pastikan topik yang diterbitkan ada sekurang-kurangnya satu kandungan.
export const courseModules = latihan.table(
  "course_modules",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id),
    title: varchar("title", { length: 255 }).notNull(),
    youtubeVideoId: varchar("youtube_video_id", { length: 20 }),
    fileKey: varchar("file_key", { length: 512 }),
    fileNama: varchar("file_nama", { length: 255 }),
    fileSaizBytes: integer("file_saiz_bytes"),
    kandungan: text("kandungan"),
    durationMinutes: integer("duration_minutes"),
    orderIndex: integer("order_index").notNull().default(0),
    status: moduleStatusEnum("status").notNull().default("draf"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "course_modules_kandungan_ck",
      sql`status = 'draf' OR youtube_video_id IS NOT NULL OR file_key IS NOT NULL OR kandungan IS NOT NULL`,
    ),
    check(
      "course_modules_fail_lengkap_ck",
      sql`(file_key IS NULL AND file_nama IS NULL AND file_saiz_bytes IS NULL) OR (file_key IS NOT NULL AND file_nama IS NOT NULL AND file_saiz_bytes IS NOT NULL)`,
    ),
  ],
);

// Progres peserta per topik (self-paced). Lengkap modul = semua topik published selesai.
export const moduleProgress = latihan.table(
  "module_progress",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => courseModules.id),
    completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("module_progress_user_module_unique").on(t.userId, t.moduleId)],
);

// Kuiz gate kursus — passing score & had cubaan dikuatkuasakan app-layer (PRD §8.3).
// kind 'akhir' = gate lulus; 'awal' tiada passing score (penilaian awal, Fasa lain).
export const quizzes = latihan.table(
  "quizzes",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id),
    kind: quizKindEnum("kind").notNull(),
    passingScore: integer("passing_score"),
    questions: jsonb("questions").notNull(),
    attemptsAllowed: integer("attempts_allowed").notNull().default(3),
  },
  (t) => [
    unique("quizzes_course_kind_unique").on(t.courseId, t.kind),
    check("quizzes_passing_score_ck", sql`kind = 'awal' OR passing_score IS NOT NULL`),
  ],
);

// Satu baris = satu cubaan. Cubaan 'dalam_proses' boleh disambung semula selepas
// login semula; hanya satu cubaan dalam proses dibenarkan per (kuiz, peserta).
// score & passed NULL selagi dalam proses.
export const quizAttempts = latihan.table(
  "quiz_attempts",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    attemptNo: integer("attempt_no").notNull(),
    status: quizAttemptStatusEnum("status").notNull(),
    answers: jsonb("answers").notNull().default(sql`'{}'::jsonb`),
    score: integer("score"),
    passed: boolean("passed"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("quiz_attempts_quiz_user_no_unique").on(t.quizId, t.userId, t.attemptNo),
    uniqueIndex("quiz_attempts_satu_dalam_proses_uq")
      .on(t.quizId, t.userId)
      .where(sql`status = 'dalam_proses'`),
    check(
      "quiz_attempts_skor_ck",
      sql`status = 'dalam_proses' OR (score IS NOT NULL AND passed IS NOT NULL)`,
    ),
  ],
);

// Pendaftaran/enrollment peserta ke kursus (Struktur Repo §2.3).
export const registrations = latihan.table(
  "registrations",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    status: registrationStatusEnum("status").notNull().default("mohon"),
    sebabTolak: text("sebab_tolak"),
    sebabTarikDiri: text("sebab_tarik_diri"),
    importedLegacy: boolean("imported_legacy").notNull().default(false),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("registrations_course_user_unique").on(t.courseId, t.userId)],
);
