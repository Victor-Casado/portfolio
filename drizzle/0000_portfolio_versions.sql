CREATE TABLE IF NOT EXISTS "portfolio_versions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "status" text NOT NULL,
  "content" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "published_at" timestamp with time zone
);

CREATE INDEX IF NOT EXISTS "portfolio_versions_status_updated_idx"
  ON "portfolio_versions" ("status", "updated_at" DESC);
