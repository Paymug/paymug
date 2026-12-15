export const dataTablePageSizes = [10, 25, 50, 100];
export const defaultPageSize = 25;

/** One page of `rows`. `requested` counts from 1; `page` counts from 0. */
export function slicePage<Row>(
  rows: Row[],
  requested: unknown,
  pageSize: number = defaultPageSize,
) {
  const size = dataTablePageSizes.includes(pageSize)
    ? pageSize
    : defaultPageSize;
  const last = Math.max(0, Math.ceil(rows.length / size) - 1);
  const page = Math.min(
    last,
    Math.max(0, (Math.trunc(Number(requested)) || 1) - 1),
  );
  return {
    rows: rows.slice(page * size, (page + 1) * size),
    page,
    total: rows.length,
  };
}
