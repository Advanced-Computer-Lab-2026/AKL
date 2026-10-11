/**
 * @file sortAndPage.js
 * @description Sorts a whole list on the server, then cuts one page out of it, so the order holds across every page.
 */

const collator = new Intl.Collator(undefined, { numeric: true });

/**
 * @param {Object[]} rows - The full, already default-ordered list.
 * @param {{ sortBy?: string, sortOrder?: "asc"|"desc", page?: number, limit?: number }} query
 * @param {(row: Object, key: string) => string|number|undefined} valueOf - Sort value of a row for a key.
 * @returns {Object[]|{ data: Object[], meta: { page: number, limit: number, total: number } }}
 *   The sorted rows, or one page of them with `meta` when `page` is given.
 */
const sortAndPage = (rows, { sortBy, sortOrder, page, limit = 10 } = {}, valueOf) => {
  let sorted = rows;
  if (sortBy) {
    const direction = sortOrder === "desc" ? -1 : 1;
    // Array.sort is stable, so equal values keep the default order.
    sorted = [...rows].sort((a, b) => {
      const x = valueOf(a, sortBy);
      const y = valueOf(b, sortBy);
      if (x === undefined || y === undefined) return 0;
      return direction * (typeof x === "number" ? x - y : collator.compare(String(x), String(y)));
    });
  }
  if (!page) return sorted;

  const lastPage = Math.max(1, Math.ceil(sorted.length / limit));
  const current = Math.min(page, lastPage);
  return {
    data: sorted.slice((current - 1) * limit, current * limit),
    meta: { page: current, limit, total: sorted.length },
  };
};

/** Sends a list endpoint's result as a plain list or, when paginated, with its `meta`. */
const sendList = (res, result) =>
  res.json(Array.isArray(result) ? { success: true, data: result } : { success: true, ...result });

module.exports = { sortAndPage, sendList };
