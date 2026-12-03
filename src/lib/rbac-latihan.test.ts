// Self-check ringkas — jalankan: npx tsx src/lib/rbac-latihan.test.ts
// Ujian can() untuk course, module, quiz dan registration (spec Slice A Langkah 5).
import assert from "node:assert/strict";
import { can, type RoleAssignment } from "./rbac";

const hq: RoleAssignment = { code: "hq_admin", negeriId: null, daerahId: null, venueId: null };
const adminJohor: RoleAssignment = { code: "admin_negeri", negeriId: "johor", daerahId: null, venueId: null };
const adminDaerah: RoleAssignment = { code: "admin_daerah", negeriId: "johor", daerahId: "jb", venueId: null };
const picPremis: RoleAssignment = { code: "pic_premis", negeriId: "johor", daerahId: null, venueId: "v1" };
const penceramah: RoleAssignment = { code: "penceramah", negeriId: null, daerahId: null, venueId: null };
const peserta: RoleAssignment = { code: "peserta", negeriId: null, daerahId: null, venueId: null };

const JOHOR = { negeriId: "johor" };
const KEDAH = { negeriId: "kedah" };

async function main() {
  // ---- module ----
  // hq_admin: penuh
  assert.equal(await can({ roles: [hq] }, "create", "module", JOHOR), true);
  assert.equal(await can({ roles: [hq] }, "update", "module", KEDAH), true);
  assert.equal(await can({ roles: [hq] }, "delete", "module", JOHOR), true);
  // admin_negeri: CRUD dalam negeri sendiri sahaja, tiada delete
  assert.equal(await can({ roles: [adminJohor] }, "create", "module", JOHOR), true);
  assert.equal(await can({ roles: [adminJohor] }, "update", "module", JOHOR), true);
  assert.equal(await can({ roles: [adminJohor] }, "update", "module", KEDAH), false, "skop negeri lain");
  assert.equal(await can({ roles: [adminJohor] }, "delete", "module", JOHOR), false, "tiada delete");
  // admin_daerah: baca sahaja
  assert.equal(await can({ roles: [adminDaerah] }, "read", "module", JOHOR), true);
  assert.equal(await can({ roles: [adminDaerah] }, "update", "module", JOHOR), false);
  // peserta: baca sahaja (route tambah semakan pendaftaran)
  assert.equal(await can({ roles: [peserta] }, "read", "module", JOHOR), true);
  assert.equal(await can({ roles: [peserta] }, "create", "module", JOHOR), false);
  assert.equal(await can({ roles: [peserta] }, "update", "module", JOHOR), false);
  // peranan lain: tiada akses modul langsung
  assert.equal(await can({ roles: [picPremis] }, "read", "module", JOHOR), false);
  assert.equal(await can({ roles: [penceramah] }, "read", "module", JOHOR), false);

  // ---- quiz ----
  assert.equal(await can({ roles: [hq] }, "create", "quiz", JOHOR), true);
  assert.equal(await can({ roles: [adminJohor] }, "update", "quiz", JOHOR), true);
  assert.equal(await can({ roles: [adminJohor] }, "update", "quiz", KEDAH), false);
  assert.equal(await can({ roles: [adminJohor] }, "delete", "quiz", JOHOR), false);
  assert.equal(await can({ roles: [adminDaerah] }, "create", "quiz", JOHOR), false, "daerah tak cipta kuiz");
  assert.equal(await can({ roles: [adminDaerah] }, "read", "quiz", JOHOR), true);
  assert.equal(await can({ roles: [peserta] }, "read", "quiz"), true);
  assert.equal(await can({ roles: [peserta] }, "update", "quiz", JOHOR), false, "peserta tak edit kuiz");
  assert.equal(await can({ roles: [penceramah] }, "read", "quiz"), false);

  // ---- course ----
  assert.equal(await can({ roles: [peserta] }, "read", "course"), true);
  assert.equal(await can({ roles: [peserta] }, "create", "course"), false);
  assert.equal(await can({ roles: [adminJohor] }, "update", "course", KEDAH), false);
  assert.equal(await can({ roles: [adminDaerah] }, "update", "course", JOHOR), true);

  // ---- registration ----
  assert.equal(await can({ roles: [peserta] }, "create", "registration"), true, "daftar sendiri");
  assert.equal(await can({ roles: [peserta] }, "read", "registration"), true);
  assert.equal(await can({ roles: [peserta] }, "approve", "registration"), false, "peserta tak lulus diri sendiri");
  assert.equal(await can({ roles: [hq] }, "approve", "registration"), true);
  assert.equal(await can({ roles: [adminDaerah] }, "approve", "registration", JOHOR), false);

  // ---- berbilang peranan: satu peranan cukup ----
  assert.equal(await can({ roles: [peserta, adminJohor] }, "update", "module", JOHOR), true);
  assert.equal(await can({ roles: [peserta, adminJohor] }, "update", "module", KEDAH), false);

  console.log("rbac-latihan.test.ts: semua assertion lulus");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
