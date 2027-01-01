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
          // Native snapshots would cover the changing backgrounds in recordDemoFrames.
          captureCanvas: { recordCanvas: false },
        },
      });
      return posthog;
    }).catch(() => {
      console.warn("PostHog could not start");
      return null;
    })
  : null;

export function track(event: string, properties?: Record<string, unknown>, leaving = false) {
  // A closing page only gets to send a beacon.
  const options = leaving ? { transport: "sendBeacon", send_instantly: true } as const : undefined;
  void analytics?.then((client) => client?.capture(event, properties, options)).catch(() => {
    console.warn("PostHog could not capture", event);
  });
}

// Demo events don't bubble out of the iframe to PostHog's document listeners.
export function trackDemo(document: Document, projectId: string) {
  if (!analytics) return;
  const capture = (event: Event) => {
    const target = event.target as Element | null;
    if (!target?.closest) return;
    const control = target.closest("button, a, input, select, form, [role=button]");
    if (!control) return;
    track("demo_interaction", {
      project_id: projectId,
      action: event.type,
      element: control.localName,
      control: control.id || undefined,
      label: control.getAttribute("aria-label") || control.textContent?.trim().slice(0, 100),
      value: control.matches("input[type=range], select") ? (control as HTMLInputElement).value : undefined,
    });
  };
  for (const event of ["click", "change", "submit"]) document.addEventListener(event, capture, true);

  const stage = document.getElementById("stage");
  const bid = document.querySelector<HTMLButtonElement>("#main[data-act=main]");
  // Replay stops after five minutes without activity, and doesn't count key presses.
  document.addEventListener("keydown", () => {
    void analytics.then((client) => client?.markUserActivity("demo_key"));
  }, true);
  const fail = (error: unknown) => void analytics.then((client) => client?.captureException(error, { project_id: projectId }));
  const onError = (event: ErrorEvent) => fail(event.error ?? event.message);
  const onUnhandledRejection = (event: PromiseRejectionEvent) => fail(event.reason);
  const trackErrors = (view: Window | null) => {
    view?.addEventListener("error", onError);
    view?.addEventListener("unhandledrejection", onUnhandledRejection);
  };
  trackErrors(document.defaultView);
  // DeveloperRoyale recreates its same-origin match frame when seeking backwards.
  const gameScreen = document.getElementById("screen");
  if (gameScreen) {
    // Stable handlers avoid adding another listener if the initial blank frame
    // and its first same-origin navigation share a window.
    const trackMatch = (frame: HTMLIFrameElement) => trackErrors(frame.contentDocument?.defaultView ?? null);
    gameScreen.querySelectorAll("iframe").forEach(trackMatch);
    gameScreen.addEventListener("load", (event) => {
      const target = event.target as Element | null;
      if (target?.localName === "iframe") trackMatch(target as HTMLIFrameElement);
    }, true);
  }
  // A demo can show Try again before the iframe's load event attaches analytics.
  const reportFailure = () => {
    const reason = document.body.dataset.demoFailure;
    if (reason) track("demo_failed", { project_id: projectId, reason });
  };
  reportFailure();
  const failures = new MutationObserver(reportFailure);
  failures.observe(document.body, { attributes: true, attributeFilter: ["data-demo-failure"] });
  // Read before the Scrabble bot handles the key, which can change all three.
  let intro = false, ready = false, bidding = false;
  if (bid) document.defaultView?.addEventListener("keydown", () => {
    intro = document.body.classList.contains("v-intro");
    ready = !bid.disabled;
    bidding = ready && !document.getElementById("pass")?.hidden;
  }, true);
  if (stage || bid) document.defaultView?.addEventListener("keydown", (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const rotate = stage && event.target === stage && /^Arrow(Left|Right|Up|Down)$/.test(event.key);
    // It ignores bid keys outside a round, and leaves Enter on a focused button to its click.
    const play = event.key === "Enter" ? event.defaultPrevented && (intro || ready)
      : event.key === "Escape" ? event.defaultPrevented && intro
        : bidding && !intro && /^([0-9]|ArrowUp|ArrowDown|Backspace)$/.test(event.key);
    if (rotate || play) track("demo_interaction", { project_id: projectId, action: "key", key: event.key });
  });
  let start: PointerEvent | undefined;
  stage?.addEventListener("pointerdown", (event) => { start = event; });
  stage?.addEventListener("pointercancel", () => { start = undefined; });
  stage?.addEventListener("pointerup", (event) => {
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.clientX, dy = event.clientY - start.clientY;
    start = undefined;
    track("demo_interaction", { project_id: projectId, action: dx || dy ? "drag" : "tap", dx, dy, pointer: event.pointerType });
  });
  void analytics.then((client) => {
    if (client) recordDemoFrames(document, () => client.sessionRecordingStarted());
  });
}

// PostHog samples canvases in the top document only. A CSS background behind an
// opaque canvas is hidden live and visible on the blank replay canvas.
function recordDemoFrames(doc: Document, recording: () => boolean) {
  const view = doc.defaultView;
  if (!view || !doc.querySelector("canvas, #screen")) return;
  const buffer = document.createElement("canvas");
  const context = buffer.getContext("2d", { willReadFrequently: true });
  if (!context) return;
  const pending = new WeakSet<HTMLCanvasElement>();
  const saved = new WeakMap<HTMLCanvasElement, number>();

  function sample(canvas: HTMLCanvasElement, surface: HTMLElement = canvas) {
    if (!context || pending.has(canvas) || !canvas.width || !canvas.height || !canvas.clientWidth || !canvas.clientHeight) return;
    if (canvas.checkVisibility?.({ visibilityProperty: true }) === false) return;
    const scale = Math.min(1, 480 / Math.max(canvas.width, canvas.height));
    buffer.width = Math.round(canvas.width * scale);
    buffer.height = Math.round(canvas.height * scale);
    if (!buffer.width || !buffer.height) return;
    context.drawImage(canvas, 0, 0, buffer.width, buffer.height);
    const pixels = new Uint32Array(context.getImageData(0, 0, buffer.width, buffer.height).data.buffer);
    let hash = 0, opaque = true, drawn = false;
    for (const pixel of pixels) {
      hash = Math.imul(hash, 31) + pixel | 0;
      if (pixel >>> 24 < 255) opaque = false;
      if (pixel & 0xfcfcfc) drawn = true;
    }
    // A paused or finished match has already cleared its WebGL buffer to black. Keep the last frame it showed.
    if (surface !== canvas && !drawn) return;
    // Visitors would see an old frame through a transparent canvas.
    if (!opaque) {
      if (surface === canvas) surface.style.backgroundImage = "";
      saved.delete(canvas);
      return;
    }
    if (saved.get(canvas) === hash) return;
    pending.add(canvas);
    buffer.toBlob((blob) => {
      if (!blob) return pending.delete(canvas);
      const reader = new FileReader();
      reader.onloadend = () => {
        pending.delete(canvas);
        if (!canvas.isConnected || !surface.isConnected || !reader.result || !recording()) return;
        saved.set(canvas, hash);
        // A paused match keeps its canvas size when the window changes, so its frame can be larger than the canvas.
        surface.style.backgroundSize = surface === canvas ? "100% 100%" : `${canvas.clientWidth}px ${canvas.clientHeight}px`;
        // A repeat would show the opposite edge through a see-through border.
        surface.style.backgroundRepeat = "no-repeat";
        surface.style.backgroundImage = `url("${reader.result}")`;
      };
      reader.readAsDataURL(blob);
    }, "image/jpeg", 0.55); // Safari can't encode WebP and would save a large PNG.
  }

  // Use the demo's clock, after it has drawn and before WebGL clears its buffer.
  let last = 0;
  function frame(time: number) {
    if (!view || !view.frameElement?.isConnected) return;
    view.requestAnimationFrame(frame);
    if (time - last < 250) return;
    last = time;
    if (doc.hidden || !view.frameElement.clientWidth || !recording()) return;
    doc.querySelectorAll("canvas").forEach((canvas) => sample(canvas));
    // The match runs in a second iframe. Put its replay image on that frame.
    const game = doc.querySelector<HTMLIFrameElement>("#screen iframe");
    const canvas = game?.contentDocument?.querySelector("canvas");
    if (game && canvas) sample(canvas, game);
  }
  view.requestAnimationFrame(frame);
}
