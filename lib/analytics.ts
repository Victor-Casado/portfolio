const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;

// Start loading with the page, without blocking hydration or losing early chat events.
const analytics = typeof window !== "undefined" && token
  ? import("posthog-js").then(({ default: posthog }) => {
      posthog.init(token, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
        defaults: "2026-08-30",
        autocapture: { capture_copied_text: true },
        capture_dead_clicks: true,
        capture_heatmaps: true,
        capture_exceptions: true,
        capture_performance: { web_vitals: true, network_timing: true },
        session_recording: {
          sampleRate: 1,
          maskAllInputs: false,
          captureCanvas: { recordCanvas: true },
        },
      });
      return posthog;
    }).catch(() => {
      console.warn("PostHog could not start");
      return null;
    })
  : null;

export function track(event: string, properties?: Record<string, unknown>) {
  void analytics?.then((client) => client?.capture(event, properties)).catch(() => {
    console.warn("PostHog could not capture", event);
  });
}

// Demo events don't bubble out of the iframe to PostHog's document listeners.
export function trackDemo(document: Document, projectId: string) {
  if (!analytics) return;
  const capture = (event: Event) => {
    const target = event.target as Element | null;
    if (!target?.closest) return;
    const control = target.closest("button, a, input, select, [role=button]") ?? target;
    track("demo_interaction", {
      project_id: projectId,
      action: event.type,
      element: control.localName,
      control: control.getAttribute("aria-label") || control.id || control.textContent?.trim().slice(0, 100),
      value: control.localName === "input" ? (control as HTMLInputElement).value : undefined,
    });
  };
  for (const event of ["click", "change", "submit"]) document.addEventListener(event, capture, true);
}
