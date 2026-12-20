import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminRequest, type AdminPage } from "@/api/admin";

type Filters = { page: number; size: number; search: string };

export function useAdminList<F extends Filters, Row>(
    userId: number, resource: "users" | "items", initial: F,
    params: (filter: F) => URLSearchParams, readRow: (row: Row) => Row,
) {
    const client = useQueryClient();
    const top = useRef<HTMLElement>(null);
    const [filter, setFilter] = useState(initial);
    const [search, setSearch] = useState("");
    const term = search.trim();
    const searching = filter.search !== term;

    useEffect(() => {
        if (!searching) return;
        const timer = window.setTimeout(() => {
            setFilter(current => ({ ...current, search: term, page: 1 }));
        }, term ? 250 : 0);
        return () => window.clearTimeout(timer);
    }, [term, searching]);

    const key = [`admin-${resource}`, userId];
    const query = useQuery({
        queryKey: [...key, filter],
        queryFn: async ({ signal }) => {
            const page = await adminRequest<AdminPage<Row>>(client, userId, resource, { query: params(filter), signal });
            return { count: page.count, results: page.results.map(readRow) };
        },
        enabled: !searching,
        retry: false,
        gcTime: 0,
        networkMode: "always",
    });

    const count = query.data?.count;
    useEffect(() => {
        if (count === undefined) return;
        const last = Math.max(1, Math.ceil(count / filter.size));
        if (filter.page > last) setFilter(current => ({ ...current, page: last }));
    }, [count, filter.page, filter.size]);

    function update(changes: Partial<F>) {
        setFilter(current => ({ ...current, ...changes, page: 1 }));
    }

    function reset() {
        setSearch("");
        setFilter(initial);
    }

    function changePage(page: number, size: number) {
        setFilter(current => ({ ...current, page: current.size === size ? page : 1, size }));
        top.current?.scrollIntoView({ block: "start" });
    }

    return { top, key, query, filter, search, setSearch, searching, update, reset, changePage };
}
