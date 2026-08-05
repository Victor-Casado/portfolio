import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyAdminSession } from "./session";

export const ADMIN_COOKIE = "portfolio-admin";

function requiredSecret(name: "ADMIN_PASSWORD" | "SESSION_SECRET", minimumLength: number) {
  const value = process.env[name];
  if (!value || value.length < minimumLength) {
    throw new Error(`${name} must contain at least ${minimumLength} characters`);
  }
  return value;
}

export function getAdminPassword() {
  return requiredSecret("ADMIN_PASSWORD", 12);
}

export function getSessionSecret() {
  return requiredSecret("SESSION_SECRET", 32);
}

export async function isAdmin() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return token ? verifyAdminSession(token, getSessionSecret()) : false;
}

export async function requireAdmin() {
  if (!(await isAdmin().catch(() => false))) redirect("/admin/login");
}
