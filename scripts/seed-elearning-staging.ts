// Seed e-Learning untuk STAGING sahaja (spec Slice A Langkah 5).
// 4 kursus kosong (status draf) dengan tajuk topik sahaja. Kandungan sebenar diisi
// staf BLPP melalui CMS. Tiada data rekaan dalam prod.
//
// Guard:
//   - Nama DB mesti tepat "xblpp_staging".
//   - Mesti ada SEED_STAGING_CONFIRM=yes (sengaja, supaya tak jalan tanpa sengaja).
//   - Idempotent: kod kursus sedia ada dilangkau; tajuk topik sedia ada dilangkau.
//
// Jalankan (di VPS, dalam rangkaian DB staging):
//   SEED_STAGING_CONFIRM=yes DATABASE_URL=postgres://.../xblpp_staging npx tsx scripts/seed-elearning-staging.ts
import postgres from "postgres";

function fail(message: string): never {
  console.error(`RALAT: ${message}`);
  process.exit(1);
}

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) fail("DATABASE_URL tiada.");
const dbUrl = new URL(DATABASE_URL);
if (dbUrl.pathname !== "/xblpp_staging") {
  fail(`Nama DB mesti tepat 'xblpp_staging' (dapat '${dbUrl.pathname.slice(1)}').`);
}
if (process.env.SEED_STAGING_CONFIRM !== "yes") {
  fail("Tetapkan SEED_STAGING_CONFIRM=yes untuk mengesahkan seed staging.");
}

// Kursus pertama: tajuk & topik dari peta modul ebook "Guna AI Dengan Yakin" (7 bab).
// Kursus lain: tajuk dari spec; topik masih PLACEHOLDER — tukar melalui CMS.
const TOPIK_PLACEHOLDER = ["Topik 1", "Topik 2", "Topik 3"];
const KURSUS: { code: string; title: string; topik: string[] }[] = [
  {
    code: "AI-ASAS",
    title: "Guna AI Dengan Yakin",
    topik: [
      "Kenali AI Tanpa Jargon",
      "Guna Dengan Selamat",
      "Seni Berbual Dengan AI",
      "Halusinasi: Kenali dan Atasi",
      "AI Untuk Kertas Kerja dan Dokumentasi",
      "AI Untuk Persuratan",
      "AI Untuk Poster dan Gambar",
    ],
  },
  { code: "AI-PERTENGAHAN", title: "Kemahiran AI Pertengahan", topik: TOPIK_PLACEHOLDER },
  { code: "MO-ASAS", title: "Microsoft Office Asas", topik: TOPIK_PLACEHOLDER },
  { code: "MO-LANJUTAN", title: "Microsoft Office Lanjutan", topik: TOPIK_PLACEHOLDER },
];

const sql = postgres(DATABASE_URL, { max: 1 });

async function main() {
  console.log(`Sasaran: ${dbUrl.host}${dbUrl.pathname}`);
  let kursusBaharu = 0;
  let topikBaharu = 0;

  await sql.begin(async (tx) => {
    for (const k of KURSUS) {
      const inserted = await tx`
        insert into latihan.courses (id, course_code, title, duration_hours, max_participants, status, delivery_mode)
        values (gen_random_uuid(), ${k.code}, ${k.title}, 1, 100, 'draft', 'online_rakaman')
        on conflict (course_code) do nothing
        returning id`;
      kursusBaharu += inserted.length;

      const [course] = await tx`select id from latihan.courses where course_code = ${k.code}`;
      for (let idx = 0; idx < k.topik.length; idx++) {
        const tajuk = k.topik[idx];
        const row = await tx`
          insert into latihan.course_modules (id, course_id, title, order_index, status)
          select gen_random_uuid(), ${course.id}, ${tajuk}, ${idx + 1}, 'draf'
          where not exists (
            select 1 from latihan.course_modules where course_id = ${course.id} and title = ${tajuk}
          )
          returning id`;
        topikBaharu += row.length;
      }
    }
  });

  console.log(`Kursus baharu: ${kursusBaharu} (kod sedia ada dilangkau)`);
  console.log(`Topik baharu: ${topikBaharu} (tajuk sedia ada dilangkau)`);
  await sql.end();
}

main().catch(async (err) => {
  console.error("RALAT:", err);
  await sql.end({ timeout: 1 }).catch(() => {});
  process.exit(1);
});
