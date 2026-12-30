// Vite rewrites imported files, but not URLs supplied to Image or fetch.
// Keep the app router on the document origin and only prefix public files.
export function assetUrl(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path
  return import.meta.env.BASE_URL + path.slice(1)
}

declare const __CAMPUS_LIGHT_REVISIONS__: Record<string, string>

export function lightAssetUrl(file: string) {
  const revision = typeof __CAMPUS_LIGHT_REVISIONS__ === 'undefined' ? undefined : __CAMPUS_LIGHT_REVISIONS__[file]
  return assetUrl('/game/real/' + file + (revision ? '?rev=' + revision : ''))
}
