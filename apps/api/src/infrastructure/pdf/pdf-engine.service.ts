import { ServiceUnavailableError } from "@bizpilot/shared";

export interface PdfRenderSemaphoreOptions {
  maxConcurrent: number;
  renderTimeoutMs: number;
}

/**
 * Bounded concurrency semaphore for PDF rendering (`PDF_MAX_CONCURRENT_RENDERS`)
 * returning HTTP 503 Retry-After when saturated.
 */
export class PdfRenderSemaphore {
  private activeCount = 0;

  constructor(private readonly options: PdfRenderSemaphoreOptions) {}

  async run<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (this.activeCount >= this.options.maxConcurrent) {
      throw new ServiceUnavailableError("PDF renderer is at capacity; please retry shortly", 5);
    }

    this.activeCount += 1;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
    }, this.options.renderTimeoutMs);

    try {
      return await task(controller.signal);
    } finally {
      clearTimeout(timeout);
      this.activeCount -= 1;
    }
  }
}
