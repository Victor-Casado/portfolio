import { redirect } from "next/navigation";
import Link from "next/link";
import { isAdmin } from "@/lib/auth/admin";

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await isAdmin().catch(() => false)) redirect("/admin");
  const { error } = await searchParams;
  return <main className="admin-login">
    <section>
      <div className="brand-mark">VC</div>
      <span className="eyebrow">Private workspace</span>
      <h1>Portfolio admin</h1>
      <p>Edit the database-backed portfolio, preview drafts, and publish one coherent snapshot to the site and agent.</p>
      <form method="post" action="/api/admin/login">
        <label htmlFor="password">Admin password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
        {error && <div className="admin-error" role="alert">That password was not accepted.</div>}
        <button type="submit">Open workspace</button>
      </form>
      <Link href="/">← Back to portfolio</Link>
    </section>
  </main>;
}
