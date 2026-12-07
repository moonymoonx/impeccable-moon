/**
 * Normalizes internal routes and public asset paths against Astro's BASE_URL
 * so switching between root hosting and subpath hosting requires only one config edit.
 */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  if (!cleanPath) {
    return normalizedBase;
  }
  return `${normalizedBase}${cleanPath}`;
}
