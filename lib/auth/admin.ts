import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyAdminSession } from "./session";

export const ADMIN_COOKIE = "portfolio-admin";

function sessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters");
  }
  return secret;
}

export async function isAdmin() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return token ? verifyAdminSession(token, sessionSecret()) : false;
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}

export function getSessionSecret() {
  return sessionSecret();
}
