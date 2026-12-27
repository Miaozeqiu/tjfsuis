// Vite rewrites imported files, but not URLs supplied to Image or fetch.
// Keep the app router on the document origin and only prefix public files.
export function assetUrl(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path
  return import.meta.env.BASE_URL + path.slice(1)
}
