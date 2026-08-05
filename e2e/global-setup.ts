import { request } from "@playwright/test";
import { testPortfolio } from "../lib/portfolio/test-fixture";

const baseURL = "http://localhost:3100";

export default async function globalSetup() {
  const admin = await request.newContext({ baseURL });
  try {
    const login = await admin.post("/api/admin/login", {
      form: { password: "portfolio-test-password" },
      headers: { Origin: baseURL },
    });
    if (!login.ok()) {
      throw new Error(`Could not authenticate the test admin: ${login.status()}`);
    }

    const publish = await admin.post("/api/admin/content", {
      data: { action: "publish", content: testPortfolio },
      headers: { Origin: baseURL },
    });
    if (!publish.ok()) {
      throw new Error(`Could not publish the fictional test fixture: ${await publish.text()}`);
    }
  } finally {
    await admin.dispose();
  }
}
