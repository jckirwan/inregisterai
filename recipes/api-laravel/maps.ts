/**
 * Turns Laravel's page of records into what the `paged-list` recipe reads: the site's own code, registered as a map
 * (contract/maps.json). It takes a resource collection over `paginate()` (`data`, `meta`) and plain `paginate()` JSON.
 */

export interface PagedRow {
  readonly key: string;
  readonly cells: readonly string[];
}

export interface PagedRows {
  readonly rows: readonly PagedRow[];
  readonly total: number;
  readonly pages: number;
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** `row` says which columns one record fills. */
export function pagedRows<Item>(row: (item: Item) => PagedRow): (answer: unknown) => PagedRows {
  return answer => {
    const body = isRecord(answer) ? answer : {};
    const meta = isRecord(body['meta']) ? body['meta'] : body;
    const { total, last_page: pages } = meta;
    const data = body['data'];
    if (!Array.isArray(data) || typeof total !== 'number' || typeof pages !== 'number') {
      throw new Error('This answer has no data, total and last_page. Use paginate(): simplePaginate() and cursorPaginate() do not count the records.');
    }
    // The contract has already checked each record against what the call returns.
    return { rows: (data as readonly Item[]).map(row), total, pages };
  };
}
