import { auth, signOut } from "@/lib/auth";
import { ms } from "@/constants/ms";

// Profil ringkas dan log keluar. Tiada maklumat sensitif dipaparkan.
export default async function ProfilPage() {
  const session = await auth();
  if (!session?.user) return null;

  async function keluar() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <div className="max-w-md space-y-6">
      <h1 className="text-2xl font-semibold text-el-navy">{ms.elearning.profil.tajuk}</h1>
      <dl className="space-y-3 rounded-lg border border-el-line bg-white p-5 text-sm">
        <div>
          <dt className="text-xs uppercase tracking-wide text-el-muted">{ms.elearning.profil.nama}</dt>
          <dd className="font-semibold text-el-ink">{session.user.name}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-el-muted">{ms.elearning.profil.emel}</dt>
          <dd className="text-el-ink">{session.user.email}</dd>
        </div>
      </dl>
      <form action={keluar}>
        <button
          type="submit"
          className="inline-flex h-9 items-center rounded-md border border-el-line bg-white px-4 text-sm font-medium text-el-ink hover:bg-el-bg"
        >
          {ms.elearning.profil.keluar}
        </button>
      </form>
    </div>
  );
}
