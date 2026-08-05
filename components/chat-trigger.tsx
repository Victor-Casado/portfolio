"use client";

import { Spark } from "./icons";

export function ChatTrigger({ prompt }: { prompt: string }) {
  return <button
    className="soft-button"
    type="button"
    aria-haspopup="dialog"
    onClick={() => window.dispatchEvent(new CustomEvent("portfolio:prompt", {
      detail: { prompt },
    }))}
  ><Spark /> Ask AI about Victor</button>;
}
