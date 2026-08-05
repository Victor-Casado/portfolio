import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth/admin";

const errors: Record<string, string> = {
  invalid: "That password was not accepted.",
  limited: "Too many attempts. Wait a few minutes and try again.",
  config: "Admin authentication is not configured on this deployment.",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await isAdmin().catch(() => false)) redirect("/admin");
  const { error } = await searchParams;

  return <main className="admin-login">
    <section>
      <Link className="admin-login-brand" href="/" aria-label="Return to portfolio"><span className="brand-mark" aria-hidden="true" /></Link>
      <span className="eyebrow">Protected workspace</span>
      <h1>Portfolio admin</h1>
      <p>Edit the portfolio database, preview drafts, and publish one coherent snapshot to the site and its AI guide.</p>
      <form method="post" action="/api/admin/login">
        <label htmlFor="password">Admin password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
        {error && <div className="admin-error" role="alert">{errors[error] ?? errors.invalid}</div>}
        <button type="submit">Open workspace</button>
      </form>
      <Link className="admin-login-back" href="/">← Back to portfolio</Link>
    </section>
  </main>;
}
