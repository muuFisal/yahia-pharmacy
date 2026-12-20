/** The only place that assigns `window.location`, so tests can replace the full-page redirect. */
export function assignLocation(url: string): void {
  window.location.href = url
}
