// Production defaults; local dev can override either backend independently.
export const BACKEND_API_BASE_URL = (
  import.meta.env?.VITE_BACKEND_API_BASE_URL || 'https://api.nguyendodinhphuong.name.vn/api/v1'
).replace(/\/+$/, '');

export const MYSQL_BACKEND_API_BASE_URL = (
  import.meta.env?.VITE_MYSQL_BACKEND_API_BASE_URL || 'https://api-demo.nguyendodinhphuong.name.vn/api/v1'
).replace(/\/+$/, '');

/** Presence-only flag: ?demoMode, ?demoMode= and ?demoMode=false all select MySQL. */
export function isDemoMode(search = typeof window !== 'undefined' ? window.location.search : ''): boolean {
  return new URLSearchParams(search).has('demoMode');
}

/** Resolve at request time, not module load time, so SPA mode changes work. */
export function getBackendApiBaseUrl(search?: string): string {
  return isDemoMode(search) ? MYSQL_BACKEND_API_BASE_URL : BACKEND_API_BASE_URL;
}

export function getBackendOrigin(search?: string): string {
  return new URL(getBackendApiBaseUrl(search)).origin;
}

/** Preserve the demo selection across internal navigation without changing unrelated params. */
export function withDemoMode(path: string, search?: string): string {
  if (!isDemoMode(search)) return path;
  const url = new URL(path, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  if (!url.searchParams.has('demoMode')) {
    url.search += `${url.search ? '&' : '?'}demoMode`;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
