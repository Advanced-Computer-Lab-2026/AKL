/**
 * Remembers each list's search and filters (its URL query) while you work in
 * its section, so "Back to …" after opening a row returns to the same filtered
 * list. Leaving the section (going to a page outside that list's path) forgets
 * them. Kept in sessionStorage, per tab; a blocked storage just remembers nothing.
 */

const KEY = "jadwal.listQueries";

type Memory = Record<string, string>;

function read(): Memory {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Memory;
  } catch {
    return {};
  }
}

function write(memory: Memory) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    // Storage blocked (private window etc.): nothing is remembered.
  }
}

/** Is `pathname` the list at `path` or a page under it? */
const isWithin = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

/**
 * Called on every navigation: keeps the query of the page just shown, and
 * forgets lists whose section was left.
 */
export function rememberLocation(pathname: string, search: string) {
  const memory = read();
  for (const path of Object.keys(memory)) {
    if (!isWithin(pathname, path)) delete memory[path];
  }
  // A page shown without a query (e.g. a list whose filters were cleared) has nothing to remember.
  if (search) memory[pathname] = search;
  else delete memory[pathname];
  write(memory);
}

/** `to` with the list's remembered query, when it has none of its own. */
export function withRememberedQuery(to: string) {
  if (to.includes("?")) return to;
  return `${to}${read()[to] ?? ""}`;
}
