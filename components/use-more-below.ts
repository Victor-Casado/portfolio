import { useEffect, useState, type DependencyList, type RefObject } from "react";

/** Whether a scroll area has content below its visible part. `deps` re-checks after the content changes. */
export function useMoreBelow(ref: RefObject<HTMLElement | null>, deps: DependencyList) {
  const [moreBelow, setMoreBelow] = useState(false);
  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    // Only the bottom padding left to scroll means all the content is in view.
    const update = () => {
      const hidden = container.scrollHeight - container.scrollTop - container.clientHeight;
      setMoreBelow(hidden > parseFloat(getComputedStyle(container).paddingBottom) + 2);
    };
    // Cards render and earlier evidence opens without scrolling, so watch sizes too.
    const observer = new ResizeObserver(update);
    observer.observe(container);
    for (const child of container.children) observer.observe(child);
    container.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      container.removeEventListener("scroll", update);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return moreBelow;
}
