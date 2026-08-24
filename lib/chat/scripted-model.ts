import type { ModelAdapter, ModelCompletion } from "./model";

export class ScriptedModelAdapter implements ModelAdapter {
  private cursor = 0;

  constructor(private readonly script: Array<ModelCompletion | Error>) {}

  async complete(): Promise<ModelCompletion> {
    const next = this.script[this.cursor++];
    if (!next) throw new Error("Scripted model exhausted");
    if (next instanceof Error) throw next;
    return next;
  }
}
