import { createDatabase } from "../lib/db/client";
import { demoPortfolio } from "../lib/portfolio/demo-content";
import { PostgresPortfolioContent } from "../lib/portfolio/postgres-content";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required");

const content = new PostgresPortfolioContent(createDatabase(databaseUrl));
await content.saveDraft(demoPortfolio);
await content.publishDraft();

console.log("Seeded and published the initial portfolio snapshot.");
process.exit(0);
