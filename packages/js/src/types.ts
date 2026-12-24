/** Tears down listeners, observers, and timers attached by an initializer. */
export type Cleanup = () => void;

/** Collects teardown callbacks and runs them once in reverse order. */
export class Disposer {
  private readonly callbacks: Cleanup[] = [];
  private disposed = false;

  add(fn: Cleanup): void {
    if (this.disposed) {
      fn();
      return;
    }
    this.callbacks.push(fn);
  }

  listen<K extends keyof HTMLElementEventMap>(
    target: HTMLElement,
    type: K,
    listener: (event: HTMLElementEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  listen<K extends keyof DocumentEventMap>(
    target: Document,
    type: K,
    listener: (event: DocumentEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  listen<K extends keyof WindowEventMap>(
    target: Window,
    type: K,
    listener: (event: WindowEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  listen(
    target: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): void;
  listen(
    target: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): void {
    target.addEventListener(type, listener, options);
    this.add(() => target.removeEventListener(type, listener, options));
  }

  observe(observer: { disconnect(): void }): void {
    this.add(() => observer.disconnect());
  }

  dispose = (): void => {
    if (this.disposed) return;
    this.disposed = true;
    for (let i = this.callbacks.length - 1; i >= 0; i -= 1) {
      this.callbacks[i]?.();
    }
    this.callbacks.length = 0;
  };
}

/** Queries matching elements inside `root`, including `root` itself when it is an Element. */
export function queryAll<T extends Element = HTMLElement>(root: ParentNode, selector: string): T[] {
  const results: T[] = [];
  if (root instanceof Element && root.matches(selector)) {
    results.push(root as unknown as T);
  }
  results.push(...root.querySelectorAll<T>(selector));
  return results;
}

/** Parses a CSS time string such as `"200ms"` or `"1.5s"` into milliseconds. */
export function parseCssTime(value: string, fallbackMs: number): number {
  const trimmed = value.trim();
  const parsed = Number.parseFloat(trimmed);
  if (!Number.isFinite(parsed)) return fallbackMs;
  return trimmed.endsWith("ms") ? parsed : parsed * 1000;
}

/** Parses a comma-separated list of CSS durations and returns the longest in milliseconds. */
export function longestCssTime(durations: string): number {
  let max = 0;
  for (const part of durations.split(",")) {
    const ms = parseCssTime(part, 0);
    if (ms > max) max = ms;
  }
  return max;
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function canFineHover(): boolean {
  return typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches;
}
