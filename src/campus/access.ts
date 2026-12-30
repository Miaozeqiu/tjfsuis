// Only built-in campuses are playable. Keep the second layout and its saves
// intact while its entrance and the cross-campus shuttle are closed.
export const machangdaoOpen = false

export function campusFor(map: unknown) {
  return machangdaoOpen && map === 'machangdao' ? 'machangdao' : 'binhai'
}
