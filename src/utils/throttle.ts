export function rafThrottle<T extends (...args: never[]) => void>(fn: T): T {
  let scheduled = false; let lastArgs: Parameters<T> | null = null;
  const wrap = ((...args: Parameters<T>) => {
    lastArgs = args;
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false; if (lastArgs) { const a = lastArgs; lastArgs = null; fn(...a); }
    });
  }) as T;
  return wrap;
}

export function rateLimit<T extends (...args: never[]) => void>(fn: T, ms: number): T {
  let last = 0; let timer: ReturnType<typeof setTimeout> | null = null; let lastArgs: Parameters<T> | null = null;
  const wrap = ((...args: Parameters<T>) => {
    const now = performance.now(); const wait = ms - (now - last);
    if (wait <= 0) { last = now; fn(...args); }
    else { lastArgs = args; if (!timer) timer = setTimeout(() => { last = performance.now(); timer = null; if (lastArgs) { const a = lastArgs; lastArgs = null; fn(...a); } }, wait); }
  }) as T;
  return wrap;
}
