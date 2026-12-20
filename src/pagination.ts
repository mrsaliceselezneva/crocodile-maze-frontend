export const defaultPageSize = 10;
export const pageSizes = [defaultPageSize, 12, 25, 50, 100];

export function readPageSize(params: URLSearchParams, fallback = defaultPageSize) {
    const size = Number(params.get("size"));
    return pageSizes.includes(size) ? size : fallback;
}

export function pageCount(total: number, size: number) {
    return Math.max(1, Math.ceil(total / size));
}
