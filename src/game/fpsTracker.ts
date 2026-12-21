const SAMPLE_COUNT = 45;

export class FpsTracker {
  private readonly samples = new Float32Array(SAMPLE_COUNT);
  private index = 0;
  private filled = 0;
  private lastEmitTime = 0;

  public fps = 60;
  public minFps = 60;
  public frameMs = 16.6;

  public record(deltaSeconds: number, nowMs: number): boolean {
    if (deltaSeconds <= 0.0001 || deltaSeconds > 1.0) {
      return false;
    }

    const ms = deltaSeconds * 1000;
    this.samples[this.index] = ms;
    this.index = (this.index + 1) % SAMPLE_COUNT;
    if (this.filled < SAMPLE_COUNT) {
      this.filled++;
    }

    // Emit stats at ~4Hz so React HUD stays lightweight
    if (nowMs - this.lastEmitTime < 250) {
      return false;
    }
    this.lastEmitTime = nowMs;

    let sum = 0;
    let worstMs = 0;
    for (let i = 0; i < this.filled; i++) {
      const sample = this.samples[i];
      sum += sample;
      if (sample > worstMs) {
        worstMs = sample;
      }
    }

    const avgMs = sum / Math.max(1, this.filled);
    this.frameMs = Math.round(avgMs * 10) / 10;
    this.fps = Math.min(240, Math.round(1000 / Math.max(avgMs, 1)));
    this.minFps = Math.min(240, Math.round(1000 / Math.max(worstMs, 1)));
    return true;
  }

  public reset(): void {
    this.samples.fill(0);
    this.index = 0;
    this.filled = 0;
    this.lastEmitTime = 0;
  }
}
