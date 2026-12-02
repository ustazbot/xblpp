import { uuid, varchar, text, integer, jsonb, timestamp, time, date, boolean, unique } from "drizzle-orm/pg-core";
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
  passingScore: integer("passing_score"),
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
export const courseModules = latihan.table("course_modules", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => uuidv7()),
  courseId: uuid("course_id")
    .notNull()
    .references(() => courses.id),
  title: varchar("title", { length: 255 }).notNull(),
  youtubeVideoId: varchar("youtube_video_id", { length: 20 }),
  durationMinutes: integer("duration_minutes").notNull().default(0),
  orderIndex: integer("order_index").notNull().default(0),
  status: moduleStatusEnum("status").notNull().default("draf"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Kuiz gate kursus — passing score & had cubaan dikuatkuasakan app-layer (PRD §8.3).
export const quizzes = latihan.table("quizzes", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => uuidv7()),
  courseId: uuid("course_id")
    .notNull()
    .references(() => courses.id),
  passingScore: integer("passing_score").notNull(),
  questions: jsonb("questions").notNull(),
  attemptsAllowed: integer("attempts_allowed").notNull().default(3),
});

export const quizAttempts = latihan.table("quiz_attempts", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => uuidv7()),
  quizId: uuid("quiz_id")
    .notNull()
    .references(() => quizzes.id),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  answers: jsonb("answers").notNull(),
  score: integer("score").notNull(),
  passed: boolean("passed").notNull(),
  attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull().defaultNow(),
});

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
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("registrations_course_user_unique").on(t.courseId, t.userId)],
);
