export function desktop(): unknown {
  return typeof window === "undefined" ? undefined : window.go?.main?.App;
}
declare global {
  interface Window {
    go?: { main?: { App?: unknown } };
  }
}
