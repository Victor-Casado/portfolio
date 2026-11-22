"use client";

/**
 * Browser-only A2UI runtime. The renderer defines custom elements when it is
 * imported, so the chat loads this module lazily instead of during SSR.
 */
import { MessageProcessor, type A2uiMessage, type ActionPayload } from "@a2ui/web_core/v0_9";
import { A2uiSurface, type ReactComponentImplementation } from "@a2ui/react/v0_9";
import { PortfolioA2uiContext, portfolioCatalog, type PortfolioA2uiEnvironment } from "./portfolio-catalog";

export type PortfolioA2uiProcessor = {
  process(messages: A2uiMessage[]): void;
  hasSurface(surfaceId: string): boolean;
  dispose(): void;
  /** Internal: used by AnswerSurface. */
  readonly inner: MessageProcessor<ReactComponentImplementation>;
};

export function createPortfolioProcessor(onAction: (action: ActionPayload) => void): PortfolioA2uiProcessor {
  const inner = new MessageProcessor<ReactComponentImplementation>([portfolioCatalog], onAction, {
    errorHandler: (error) => console.warn("[a2ui]", error),
  });
  return {
    inner,
    process: (messages) => inner.processMessages(messages),
    hasSurface: (surfaceId) => Boolean(inner.model.getSurface(surfaceId)),
    dispose: () => inner.dispose(),
  };
}

export function AnswerSurface({ processor, surfaceId, environment }: {
  processor: PortfolioA2uiProcessor;
  surfaceId: string;
  environment: PortfolioA2uiEnvironment;
}) {
  const surface = processor.inner.model.getSurface(surfaceId);
  if (!surface) return null;
  return <PortfolioA2uiContext.Provider value={environment}>
    <div className="a2ui-surface"><A2uiSurface surface={surface} /></div>
  </PortfolioA2uiContext.Provider>;
}
