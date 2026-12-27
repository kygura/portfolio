let running = 0;

/** True while a guess is being fetched, so main.tsx can tell its failures from a real one. */
export const isPrefetching = () => running > 0;

/** Fetches something the visitor will probably want next. Failures are ignored. */
export function prefetch(load: () => Promise<unknown>) {
  running++;
  load()
    .catch(() => {})
    .finally(() => running--);
}
