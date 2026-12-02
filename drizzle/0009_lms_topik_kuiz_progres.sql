CREATE TYPE "latihan"."quiz_attempt_status" AS ENUM('dalam_proses', 'dihantar');--> statement-breakpoint
CREATE TYPE "latihan"."quiz_kind" AS ENUM('awal', 'akhir');--> statement-breakpoint
CREATE TABLE "latihan"."module_progress" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"module_id" uuid NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "module_progress_user_module_unique" UNIQUE("user_id","module_id")
);
--> statement-breakpoint
ALTER TABLE "latihan"."course_modules" ALTER COLUMN "duration_minutes" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "latihan"."course_modules" ALTER COLUMN "duration_minutes" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "latihan"."quiz_attempts" ALTER COLUMN "answers" SET DEFAULT '{}'::jsonb;--> statement-breakpoint
ALTER TABLE "latihan"."quiz_attempts" ALTER COLUMN "score" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "latihan"."quiz_attempts" ALTER COLUMN "passed" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "latihan"."quizzes" ALTER COLUMN "passing_score" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "latihan"."course_modules" ADD COLUMN "file_key" varchar(512);--> statement-breakpoint
ALTER TABLE "latihan"."course_modules" ADD COLUMN "file_nama" varchar(255);--> statement-breakpoint
ALTER TABLE "latihan"."course_modules" ADD COLUMN "file_saiz_bytes" integer;--> statement-breakpoint
ALTER TABLE "latihan"."course_modules" ADD COLUMN "kandungan" text;--> statement-breakpoint
-- DISUNTING DARI JANA DRIZZLE: lajur NOT NULL baharu ditambah dulu, diisi
-- untuk baris sedia ada, baru SET NOT NULL. Tanpa ini ADD COLUMN gagal bila
-- jadual ada data.
ALTER TABLE "latihan"."quiz_attempts" ADD COLUMN "attempt_no" integer;--> statement-breakpoint
UPDATE "latihan"."quiz_attempts" qa SET "attempt_no" = s.rn FROM (SELECT id, row_number() OVER (PARTITION BY quiz_id, user_id ORDER BY attempted_at, id) AS rn FROM "latihan"."quiz_attempts") s WHERE qa.id = s.id;--> statement-breakpoint
ALTER TABLE "latihan"."quiz_attempts" ALTER COLUMN "attempt_no" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "latihan"."quiz_attempts" ADD COLUMN "status" "latihan"."quiz_attempt_status";--> statement-breakpoint
UPDATE "latihan"."quiz_attempts" SET "status" = 'dihantar' WHERE "status" IS NULL;--> statement-breakpoint
ALTER TABLE "latihan"."quiz_attempts" ALTER COLUMN "status" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "latihan"."quiz_attempts" ADD COLUMN "started_at" timestamp with time zone;--> statement-breakpoint
UPDATE "latihan"."quiz_attempts" SET "started_at" = "attempted_at" WHERE "started_at" IS NULL;--> statement-breakpoint
ALTER TABLE "latihan"."quiz_attempts" ALTER COLUMN "started_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "latihan"."quiz_attempts" ALTER COLUMN "started_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "latihan"."quizzes" ADD COLUMN "kind" "latihan"."quiz_kind";--> statement-breakpoint
UPDATE "latihan"."quizzes" SET "kind" = 'akhir' WHERE "kind" IS NULL;--> statement-breakpoint
ALTER TABLE "latihan"."quizzes" ALTER COLUMN "kind" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "latihan"."registrations" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "latihan"."module_progress" ADD CONSTRAINT "module_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "core"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "latihan"."module_progress" ADD CONSTRAINT "module_progress_module_id_course_modules_id_fk" FOREIGN KEY ("module_id") REFERENCES "latihan"."course_modules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "quiz_attempts_satu_dalam_proses_uq" ON "latihan"."quiz_attempts" USING btree ("quiz_id","user_id") WHERE status = 'dalam_proses';--> statement-breakpoint
ALTER TABLE "latihan"."courses" DROP COLUMN "passing_score";--> statement-breakpoint
ALTER TABLE "latihan"."quiz_attempts" ADD CONSTRAINT "quiz_attempts_quiz_user_no_unique" UNIQUE("quiz_id","user_id","attempt_no");--> statement-breakpoint
ALTER TABLE "latihan"."quizzes" ADD CONSTRAINT "quizzes_course_kind_unique" UNIQUE("course_id","kind");--> statement-breakpoint
ALTER TABLE "latihan"."course_modules" ADD CONSTRAINT "course_modules_kandungan_ck" CHECK (status = 'draf' OR youtube_video_id IS NOT NULL OR file_key IS NOT NULL OR kandungan IS NOT NULL);--> statement-breakpoint
ALTER TABLE "latihan"."course_modules" ADD CONSTRAINT "course_modules_fail_lengkap_ck" CHECK ((file_key IS NULL AND file_nama IS NULL AND file_saiz_bytes IS NULL) OR (file_key IS NOT NULL AND file_nama IS NOT NULL AND file_saiz_bytes IS NOT NULL));--> statement-breakpoint
ALTER TABLE "latihan"."quiz_attempts" ADD CONSTRAINT "quiz_attempts_skor_ck" CHECK (status = 'dalam_proses' OR (score IS NOT NULL AND passed IS NOT NULL));--> statement-breakpoint
ALTER TABLE "latihan"."quizzes" ADD CONSTRAINT "quizzes_passing_score_ck" CHECK (kind = 'awal' OR passing_score IS NOT NULL);