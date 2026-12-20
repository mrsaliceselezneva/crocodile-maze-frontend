import { useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminRequest, type AdminPage } from "@/api/admin";
import { pageCount } from "@/pagination";
import type { Filters as ItemFilter } from "./items/model";
import type { Filters as MonsterFilter } from "./monsters/model";
import type { UserFilter } from "./users/users";
import { listUrl } from "./listFilters";
import { useSearchDelay } from "./useSearchDelay";

export function useAdminList<F extends UserFilter | ItemFilter | MonsterFilter, Row>(
    userId: number, resource: "users" | "items" | "monsters", readFilter: (params: URLSearchParams) => F,
    params: (filter: F) => URLSearchParams, readRow: (row: Row) => Row, enabled = true,
) {
    const client = useQueryClient();
    const top = useRef<HTMLElement>(null);
    const [url, setUrl] = useSearchParams();
    const filter = useMemo(() => readFilter(url), [readFilter, url]);
    const search = filter.search;
    const searching = useSearchDelay(enabled ? search.trim() : "");

    const key = [`admin-${resource}`, userId] as const;
    const query = useQuery({
        queryKey: [...key, filter] as const,
        queryFn: async ({ signal }) => {
            const page = await adminRequest<AdminPage<Row>>(client, userId, resource, { query: params(filter), signal });
            return { count: page.count, results: page.results.map(readRow) };
        },
        placeholderData: (data, previous) => {
            if (!enabled || !previous || !("order" in filter)) return;
            const [, owner, last] = previous.queryKey;
            if (owner === userId && "order" in last && last.role === filter.role && last.search === search
                && last.size === filter.size && (last.order !== filter.order || last.descending !== filter.descending)) {
                return data;
            }
        },
        enabled: enabled && !searching,
        retry: false,
        gcTime: 0,
        networkMode: "always",
    });

    const count = query.data?.count;
    useEffect(() => {
        if (!enabled || count === undefined) return;
        const last = pageCount(count, filter.size);
        if (filter.page > last) setUrl(listUrl({ ...filter, page: last }), { replace: true });
    }, [enabled, count, filter, setUrl]);

    function update(changes: Partial<F>) {
        setUrl(listUrl({ ...filter, ...changes, page: 1 }));
    }

    function setSearch(search: string) {
        setUrl(listUrl({ ...filter, search, page: 1 }), { replace: true });
    }

    function reset() {
        const size = listUrl(filter).get("size");
        setUrl(size ? { size } : {});
    }

    function changePage(page: number, size: number) {
        setUrl(listUrl({ ...filter, page, size }));
        top.current?.scrollIntoView({ block: "start" });
    }

    return { top, key, query, filter, search, setSearch, searching, update, reset, changePage };
}
