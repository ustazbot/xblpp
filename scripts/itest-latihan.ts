// Ujian integrasi Slice A (Langkah 3) — API latihan terhadap DB THROWAWAY sahaja.
//
// Prasyarat:
//   1. Postgres throwaway tempatan, nama DB berakhir "_itest". Contoh:
//        docker run -d --name xblpp-itest-pg -e POSTGRES_PASSWORD=itest \
//          -e POSTGRES_DB=xblpp_itest -p 127.0.0.1:55432:5432 postgres:16
//   2. Migration: DATABASE_URL=... npx drizzle-kit migrate
//   3. App berjalan terhadap DB yang sama (DATABASE_URL, AUTH_SECRET, AUTH_TRUST_HOST=true,
//      NEXT_PUBLIC_BASE_URL). Lalai ITEST_BASE_URL=http://localhost:3000.
//
// Jalankan:
//   DATABASE_URL=postgres://postgres:itest@127.0.0.1:55432/xblpp_itest \
//   ITEST_BASE_URL=http://localhost:3100 npx tsx scripts/itest-latihan.ts
//
// Skrip ini MEMADAM dan MENYEMAI semula data ujian (email @uji.local, kod UJI-*).
// Ia enggan jalan pada mana-mana DB lain.
import assert from "node:assert/strict";
import postgres from "postgres";
import { hashPassword } from "../src/lib/password";

function fail(message: string): never {
  console.error(`RALAT: ${message}`);
  process.exit(1);
}

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) fail("DATABASE_URL tiada.");
const dbUrl = new URL(DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || !dbUrl.pathname.endsWith("_itest")) {
  fail("Ujian ini hanya untuk Postgres throwaway tempatan (host localhost/127.0.0.1, nama DB berakhir _itest).");
}
const BASE = process.env.ITEST_BASE_URL ?? "http://localhost:3000";

const IDS = {
  hq: "11111111-1111-1111-1111-111111111111",
  pa: "22222222-2222-2222-2222-222222222222",
  pb: "33333333-3333-3333-3333-333333333333",
  course1: "aaaaaaaa-0000-0000-0000-000000000001", // online_rakaman
  course2: "aaaaaaaa-0000-0000-0000-000000000002", // fizikal
  quiz: "cccccccc-0000-0000-0000-000000000001",
  m1: "bbbbbbbb-0000-0000-0000-000000000001",
  m2: "bbbbbbbb-0000-0000-0000-000000000002",
  m3: "bbbbbbbb-0000-0000-0000-000000000003",
};
const PASS_HQ = "UjiHQ-2026!";
const PASS_PESERTA = "UjiPeserta-2026!";

const sql = postgres(DATABASE_URL, { max: 4 });

// ---------- penyediaan data ----------
async function seed() {
  await sql`delete from latihan.module_progress where user_id in (select id from core.users where email like '%@uji.local')`;
  await sql`delete from latihan.quiz_attempts where user_id in (select id from core.users where email like '%@uji.local')`;
  await sql`delete from latihan.registrations where user_id in (select id from core.users where email like '%@uji.local')`;
  await sql`delete from latihan.quizzes where course_id in (select id from latihan.courses where course_code like 'UJI-%')`;
  await sql`delete from latihan.course_modules where course_id in (select id from latihan.courses where course_code like 'UJI-%')`;
  await sql`delete from latihan.courses where course_code like 'UJI-%'`;
  await sql`delete from core.user_roles where user_id in (select id from core.users where email like '%@uji.local')`;
  await sql`delete from core.users where email like '%@uji.local'`;

  for (const [code, nama] of [
    ["hq_admin", "HQ Admin"],
    ["peserta", "Peserta"],
  ] as const) {
    await sql`insert into core.roles (id, code, nama) select gen_random_uuid(), ${code}, ${nama}
              where not exists (select 1 from core.roles where code = ${code})`;
  }

  const hashHq = await hashPassword(PASS_HQ);
  const hashPeserta = await hashPassword(PASS_PESERTA);
  await sql`insert into core.users (id, email, password_hash, nama, status, force_password_change) values
    (${IDS.hq}, 'hq@uji.local', ${hashHq}, 'HQ Uji', 'aktif', false),
    (${IDS.pa}, 'peserta-a@uji.local', ${hashPeserta}, 'Peserta A', 'aktif', false),
    (${IDS.pb}, 'peserta-b@uji.local', ${hashPeserta}, 'Peserta B', 'aktif', false)`;
  await sql`insert into core.user_roles (id, user_id, role_id)
    select gen_random_uuid(), ${IDS.hq}, id from core.roles where code = 'hq_admin'`;
  await sql`insert into core.user_roles (id, user_id, role_id)
    select gen_random_uuid(), u.id, r.id from core.users u, core.roles r
    where r.code = 'peserta' and u.email like 'peserta-%@uji.local'`;

  await sql`insert into latihan.courses (id, course_code, title, duration_hours, max_participants, status, delivery_mode) values
    (${IDS.course1}, 'UJI-001', 'Kursus Uji Rakaman', 2, 50, 'published', 'online_rakaman'),
    (${IDS.course2}, 'UJI-002', 'Kursus Uji Fizikal', 2, 50, 'published', 'fizikal')`;
  await sql`insert into latihan.course_modules (id, course_id, title, youtube_video_id, kandungan, order_index, status) values
    (${IDS.m1}, ${IDS.course1}, 'Topik 1 (video)', 'dQw4w9WgXcQ', null, 1, 'published'),
    (${IDS.m2}, ${IDS.course1}, 'Topik 2 (nota)', null, 'Nota ringkas', 2, 'published'),
    (${IDS.m3}, ${IDS.course1}, 'Topik 3 (draf)', null, null, 3, 'draf')`;
  const questions = [
    { id: "s1", teks: "2+2?", pilihan: [{ id: "a", teks: "3" }, { id: "b", teks: "4" }], jawapanBetul: "b" },
    { id: "s2", teks: "KL ibu negara?", pilihan: [{ id: "a", teks: "Ya" }, { id: "b", teks: "Tidak" }], jawapanBetul: "a" },
  ];
  await sql`insert into latihan.quizzes (id, course_id, kind, passing_score, questions, attempts_allowed)
    values (${IDS.quiz}, ${IDS.course1}, 'akhir', 70, ${sql.json(questions)}, 2)`;
}

// ---------- HTTP & sesi ----------
type Jar = Map<string, string>;

function storeCookies(jar: Jar, res: Response) {
  for (const sc of res.headers.getSetCookie()) {
    const pair = sc.split(";")[0];
    const i = pair.indexOf("=");
    jar.set(pair.slice(0, i), pair.slice(i + 1));
  }
}
const cookieHeader = (jar: Jar) =>
  Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");

async function login(email: string, password: string): Promise<Jar> {
  const jar: Jar = new Map();
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`, { redirect: "manual" });
  storeCookies(jar, csrfRes);
  const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };
  const res = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded", cookie: cookieHeader(jar) },
    body: new URLSearchParams({ csrfToken, email, password, json: "true" }),
  });
  storeCookies(jar, res);
  const sessRes = await fetch(`${BASE}/api/auth/session`, { headers: { cookie: cookieHeader(jar) } });
  const sess = (await sessRes.json()) as { user?: { email?: string } };
  assert.equal(sess.user?.email, email, `log masuk gagal untuk ${email}`);
  return jar;
}

type Res = { status: number; body: any };
async function api(method: string, path: string, jar: Jar | null, json?: unknown): Promise<Res> {
  const headers: Record<string, string> = {};
  if (jar) headers.cookie = cookieHeader(jar);
  if (json !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(`${BASE}${path}`, {
    method,
    redirect: "manual",
    headers,
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
  const text = await res.text();
  let body: any = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* bukan JSON — biar body sebagai teks */
  }
  return { status: res.status, body };
}

// ---------- kes ujian ----------
let passed = 0;
const failures: string[] = [];
async function check(label: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✔ ${label}`);
  } catch (err) {
    failures.push(label);
    console.log(`  ✘ ${label}\n      ${(err as Error).message.split("\n")[0]}`);
  }
}

async function main() {
  console.log(`Sasaran: ${BASE} | DB: ${dbUrl.host}${dbUrl.pathname}`);
  console.log("Menyediakan data ujian...");
  await seed();

  const hq = await login("hq@uji.local", PASS_HQ);
  const pa = await login("peserta-a@uji.local", PASS_PESERTA);
  const pb = await login("peserta-b@uji.local", PASS_PESERTA);
  const C1 = IDS.course1;
  const C2 = IDS.course2;
  const Q = IDS.quiz;
  let a1 = "";
  let a2 = "";

  console.log("\nPeserta A: daftar, topik, kuiz");
  await check("modul sebelum daftar → 403", async () => {
    assert.equal((await api("GET", `/api/courses/${C1}/modules`, pa)).status, 403);
  });
  await check("daftar sendiri kursus rakaman → 201 diluluskan", async () => {
    const r = await api("POST", `/api/courses/${C1}/register`, pa);
    assert.equal(r.status, 201);
    assert.equal(r.body.item.status, "diluluskan");
  });
  await check("daftar semula → 200 (idempotent)", async () => {
    assert.equal((await api("POST", `/api/courses/${C1}/register`, pa)).status, 200);
  });
  await check("peserta nampak 2 topik published sahaja", async () => {
    const r = await api("GET", `/api/courses/${C1}/modules?limit=50`, pa);
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 2);
    assert.ok(r.body.items.every((i: any) => i.status === "published"));
  });
  await check("pagination limit=51 → 400", async () => {
    assert.equal((await api("GET", `/api/courses/${C1}/modules?limit=51`, pa)).status, 400);
  });
  await check("mula cubaan 1 → 201, tiada jawapan betul bocor", async () => {
    const r = await api("POST", `/api/quizzes/${Q}/attempts`, pa);
    assert.equal(r.status, 201);
    a1 = r.body.attempt.id;
    assert.equal(JSON.stringify(r.body).includes("jawapanBetul"), false);
  });
  await check("autosave s1=b → 200", async () => {
    assert.equal((await api("PATCH", `/api/attempts/${a1}`, pa, { answers: { s1: "b" } })).status, 200);
  });
  await check("pilihan tak sah → 400", async () => {
    assert.equal((await api("PATCH", `/api/attempts/${a1}`, pa, { answers: { s2: "z" } })).status, 400);
  });
  await check("soalan tak wujud → 400", async () => {
    assert.equal((await api("PATCH", `/api/attempts/${a1}`, pa, { answers: { x9: "a" } })).status, 400);
  });
  await check("sambung cubaan selepas 'login semula' → 200, jawapan kekal", async () => {
    const r = await api("POST", `/api/quizzes/${Q}/attempts`, pa);
    assert.equal(r.status, 200);
    assert.equal(r.body.attempt.id, a1);
    assert.equal(r.body.attempt.answers.s1, "b");
  });
  await check("hantar cubaan 1 (s2 salah) → 50%, gagal", async () => {
    const r = await api("POST", `/api/attempts/${a1}/submit`, pa);
    assert.equal(r.status, 200);
    assert.deepEqual([r.body.score, r.body.passed], [50, false]);
  });
  await check("hantar semula cubaan 1 → 409", async () => {
    assert.equal((await api("POST", `/api/attempts/${a1}/submit`, pa)).status, 409);
  });
  await check("cubaan 2 (attemptNo 2) → 201", async () => {
    const r = await api("POST", `/api/quizzes/${Q}/attempts`, pa);
    assert.equal(r.status, 201);
    assert.equal(r.body.attempt.attemptNo, 2);
    a2 = r.body.attempt.id;
  });
  await check("isi s2=a lalu hantar → 100%, lulus", async () => {
    assert.equal((await api("PATCH", `/api/attempts/${a2}`, pa, { answers: { s1: "b", s2: "a" } })).status, 200);
    const r = await api("POST", `/api/attempts/${a2}/submit`, pa);
    assert.deepEqual([r.body.score, r.body.passed], [100, true]);
  });
  await check("cubaan ke-3 selepas had habis → 409", async () => {
    assert.equal((await api("POST", `/api/quizzes/${Q}/attempts`, pa)).status, 409);
  });
  await check("selesai M1 → newlyCompleted, kursus belum lengkap", async () => {
    const r = await api("POST", `/api/modules/${IDS.m1}/complete`, pa);
    assert.deepEqual([r.body.newlyCompleted, r.body.courseCompleted], [true, false]);
  });
  await check("selesai M1 semula → idempotent", async () => {
    const r = await api("POST", `/api/modules/${IDS.m1}/complete`, pa);
    assert.equal(r.body.newlyCompleted, false);
  });
  await check("selesai M2 → kursus lengkap (topik + kuiz akhir lulus)", async () => {
    const r = await api("POST", `/api/modules/${IDS.m2}/complete`, pa);
    assert.deepEqual([r.body.newlyCompleted, r.body.courseCompleted], [true, true]);
  });
  await check("registrasi ada completed_at (DB)", async () => {
    const [row] = await sql`select r.completed_at from latihan.registrations r
      join core.users u on u.id = r.user_id where u.email = 'peserta-a@uji.local' and r.course_id = ${C1}`;
    assert.ok(row?.completed_at, "completed_at kosong");
  });
  await check("audit: quiz.attempt.submit wujud untuk cubaan 1 (DB)", async () => {
    const [row] = await sql`select count(*)::int as n from core.audit_logs
      where action = 'quiz.attempt.submit' and entity_id = ${a1}`;
    assert.equal(row.n, 1);
  });

  console.log("\nPengasingan & kawalan akses");
  await check("peserta B baca/hantar cubaan A → 404", async () => {
    assert.equal((await api("GET", `/api/attempts/${a2}`, pb)).status, 404);
    assert.equal((await api("POST", `/api/attempts/${a1}/submit`, pb)).status, 404);
  });
  await check("peserta B tanpa daftar: modul/kuiz/selesai → 403", async () => {
    assert.equal((await api("GET", `/api/courses/${C1}/modules`, pb)).status, 403);
    assert.equal((await api("POST", `/api/quizzes/${Q}/attempts`, pb)).status, 403);
    assert.equal((await api("POST", `/api/modules/${IDS.m1}/complete`, pb)).status, 403);
  });
  await check("kursus fizikal: daftar jadi mohon, modul 403", async () => {
    const r = await api("POST", `/api/courses/${C2}/register`, pb);
    assert.equal(r.body.item.status, "mohon");
    assert.equal((await api("GET", `/api/courses/${C2}/modules`, pb)).status, 403);
  });
  await check("peserta tak boleh cipta modul → 403", async () => {
    assert.equal((await api("POST", `/api/courses/${C1}/modules`, pa, { title: "Cuba" })).status, 403);
  });
  await check("HQ cipta topik draf → 201; peserta tak nampak draf", async () => {
    const r = await api("POST", `/api/courses/${C1}/modules`, hq, { title: "Topik draf uji", status: "draf" });
    assert.equal(r.status, 201);
    const pub = await api("GET", `/api/courses/${C1}/modules?limit=50`, pa);
    assert.equal(pub.body.total, 2);
  });
  await check("HQ: published tanpa kandungan → 400", async () => {
    assert.equal((await api("POST", `/api/courses/${C1}/modules`, hq, { title: "X", status: "published" })).status, 400);
  });
  await check("tanpa sesi → bukan 200 (middleware alih ke /login)", async () => {
    const r = await api("POST", `/api/attempts/${a2}/submit`, null);
    assert.notEqual(r.status, 200);
  });

  console.log("\nKeselamatan input & serentak");
  await check("ID bukan UUID → 404 (bukan 500)", async () => {
    assert.equal((await api("GET", `/api/courses/ABC/modules`, pa)).status, 404);
    assert.equal((await api("PATCH", `/api/attempts/ATT1`, pa, { answers: {} })).status, 404);
    assert.equal((await api("POST", `/api/attempts/ATT1/submit`, pa)).status, 404);
  });
  await check("dua mula kuiz serentak → satu 201 dan satu 200, satu cubaan dalam proses", async () => {
    assert.equal((await api("POST", `/api/courses/${C1}/register`, pb)).status, 201);
    const [r1, r2] = await Promise.all([
      api("POST", `/api/quizzes/${Q}/attempts`, pb),
      api("POST", `/api/quizzes/${Q}/attempts`, pb),
    ]);
    assert.deepEqual([r1.status, r2.status].sort(), [200, 201]);
    const [row] = await sql`select count(*)::int as n from latihan.quiz_attempts qa
      join core.users u on u.id = qa.user_id
      where u.email = 'peserta-b@uji.local' and qa.status = 'dalam_proses'`;
    assert.equal(row.n, 1);
  });

  console.log("\nCMS & kawalan edit kuiz");
  let kuizBaharu = "";
  await check("peserta tak boleh PATCH topik atau cipta kuiz → 403", async () => {
    assert.equal((await api("PATCH", `/api/modules/${IDS.m1}`, pa, { title: "Cuba" })).status, 403);
    assert.equal(
      (await api("POST", `/api/courses/${C2}/quiz`, pa, { passingScore: 50, attemptsAllowed: 1, questions: [] })).status,
      403,
    );
  });
  await check("HQ cipta kuiz kursus fizikal → 201; duplikat → 409", async () => {
    const body = {
      passingScore: 60,
      attemptsAllowed: 2,
      questions: [{ id: "q1", teks: "Soalan", pilihan: [{ id: "a", teks: "Ya" }, { id: "b", teks: "Tidak" }], jawapanBetul: "a" }],
    };
    const r = await api("POST", `/api/courses/${C2}/quiz`, hq, body);
    assert.equal(r.status, 201);
    kuizBaharu = r.body.item.id;
    assert.equal((await api("POST", `/api/courses/${C2}/quiz`, hq, body)).status, 409);
  });
  await check("cipta kuiz: jawapan betul tak wujud → 400", async () => {
    const r = await api("POST", `/api/courses/${C2}/quiz`, hq, {
      passingScore: 60,
      attemptsAllowed: 2,
      questions: [{ id: "q9", teks: "X", pilihan: [{ id: "a", teks: "A" }, { id: "b", teks: "B" }], jawapanBetul: "z" }],
    });
    assert.equal(r.status, 400);
  });
  await check("kuiz baharu tanpa cubaan: edit soalan → 200", async () => {
    const r = await api("PATCH", `/api/quizzes/${kuizBaharu}`, hq, {
      questions: [{ id: "q1", teks: "Soalan dikemas kini", pilihan: [{ id: "a", teks: "Ya" }, { id: "b", teks: "Tidak" }], jawapanBetul: "b" }],
    });
    assert.equal(r.status, 200);
  });
  await check("kuiz utama: edit soalan selepas cubaan dihantar → 409", async () => {
    const r = await api("PATCH", `/api/quizzes/${Q}`, hq, {
      questions: [{ id: "s1", teks: "Cuba ubah", pilihan: [{ id: "a", teks: "1" }, { id: "b", teks: "2" }], jawapanBetul: "a" }],
    });
    assert.equal(r.status, 409);
  });
  await check("kuiz utama: edit markah lulus sahaja → 200", async () => {
    assert.equal((await api("PATCH", `/api/quizzes/${Q}`, hq, { passingScore: 70 })).status, 200);
  });
  await check("kuiz: ID soalan berulang → 400", async () => {
    const r = await api("PATCH", `/api/quizzes/${kuizBaharu}`, hq, {
      questions: [
        { id: "x", teks: "A", pilihan: [{ id: "a", teks: "A" }, { id: "b", teks: "B" }], jawapanBetul: "a" },
        { id: "x", teks: "B", pilihan: [{ id: "a", teks: "A" }, { id: "b", teks: "B" }], jawapanBetul: "a" },
      ],
    });
    assert.equal(r.status, 400);
  });
  await check("HQ: terbitkan topik tanpa kandungan → 400; kemas kini tajuk → 200", async () => {
    assert.equal((await api("PATCH", `/api/modules/${IDS.m3}`, hq, { status: "published" })).status, 400);
    assert.equal((await api("PATCH", `/api/modules/${IDS.m3}`, hq, { title: "Topik 3 (kemas kini)" })).status, 200);
  });
  await check("peserta tak nampak topik baharu sebelum diterbitkan", async () => {
    const r = await api("GET", `/api/courses/${C1}/modules?limit=50`, pa);
    assert.ok(!r.body.items.some((i: any) => i.id === IDS.m3));
  });

  await sql.end();
  console.log(`\nKeputusan: ${passed} lulus, ${failures.length} gagal`);
  if (failures.length > 0) {
    console.log("Gagal:\n" + failures.map((f) => `  - ${f}`).join("\n"));
    process.exit(1);
  }
  console.log("itest-latihan: semua kes lulus");
}

main().catch(async (err) => {
  console.error("RALAT tidak dijangka:", err);
  await sql.end({ timeout: 1 }).catch(() => {});
  process.exit(1);
});
