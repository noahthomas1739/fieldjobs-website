// The most rows the database returns at once.
const PAGE = 1000

/** Every row of a query, however many there are. `query` makes it afresh each time, sorted by something unique. */
export async function readAll(query) {
  const rows = []
  for (;;) {
    const { data, error } = await query().range(rows.length, rows.length + PAGE - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < PAGE) return rows
  }
}

/**
 * @template T
 * @param {T[]} items
 * @param {number} size
 * @returns {T[][]}
 */
export const inGroups = (items, size) => Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size))

/** Every row for a list of ids, split up because a long list doesn't fit in one request. */
export async function readFor(ids, query) {
  const groups = await Promise.all(inGroups([...new Set(ids)], 100).map((group) => readAll(() => query(group))))
  return groups.flat()
}
