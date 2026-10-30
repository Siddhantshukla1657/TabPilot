export interface ActionRecord {
  toolName: string;
  args: Record<string, unknown>;
  result?: { ok: boolean; error?: string };
}

export class LoopGuards {
  private stepCount = 0;
  private consecutiveErrors = 0;
  private readonly history: ActionRecord[] = [];

  constructor(
    public readonly maxSteps = 25,
    public readonly maxConsecutiveErrors = 3,
    public readonly maxRepeats = 3
  ) {}

  recordAction(toolName: string, args: Record<string, unknown>): { shouldHalt: boolean; reason?: string } {
    this.stepCount++;

    if (this.stepCount > this.maxSteps) {
      return {
        shouldHalt: true,
        reason: `Reached maximum step limit (${this.maxSteps} steps). Halted to prevent infinite loop.`,
      };
    }

    const currentSig = this.getActionSignature(toolName, args);
    const lastSignatures = this.history
      .slice(-(this.maxRepeats - 1))
      .map((a) => this.getActionSignature(a.toolName, a.args));

    if (
      lastSignatures.length === this.maxRepeats - 1 &&
      lastSignatures.every((sig) => sig === currentSig)
    ) {
      return {
        shouldHalt: true,
        reason: `Loop detected: repeated identical action "${toolName}" ${this.maxRepeats} times without state change.`,
      };
    }

    this.history.push({ toolName, args });
    return { shouldHalt: false };
  }

  recordResult(ok: boolean, error?: string): { shouldHalt: boolean; reason?: string } {
    if (this.history.length > 0) {
      this.history[this.history.length - 1].result = { ok, error };
    }

    if (!ok) {
      this.consecutiveErrors++;
      if (this.consecutiveErrors >= this.maxConsecutiveErrors) {
        return {
          shouldHalt: true,
          reason: `Exceeded error budget: ${this.maxConsecutiveErrors} consecutive action failures (${error || 'Unknown error'}).`,
        };
      }
    } else {
      this.consecutiveErrors = 0;
    }

    return { shouldHalt: false };
  }

  getStepCount(): number {
    return this.stepCount;
  }

  getHistory(): ActionRecord[] {
    return [...this.history];
  }

  private getActionSignature(toolName: string, args: Record<string, unknown>): string {
    return `${toolName}:${JSON.stringify(args)}`;
  }
}

