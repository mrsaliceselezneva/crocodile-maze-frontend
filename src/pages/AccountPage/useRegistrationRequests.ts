import { useEffect, useMemo } from "react";
import { useSearchParams } from "react-router";
import { listUrl, readRequests } from "../Admin/listFilters";
import { useSearchDelay } from "../Admin/useSearchDelay";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
    acceptRejectedRegistration, approveRegistrationRequest, getRegistrationPage, rejectRegistrationRequest,
    type AdmissionRole, type RegistrationFilter, type RegistrationPage, type RegistrationRequest, type User,
} from "@/api/auth";
import { defaultPageSize, pageCount } from "@/pagination";
import { withAdminAccess } from "@/auth/session";
import { applyDecision, filterGuests } from "./studentList";

const requestsKey = (id: number) => ["registration-requests", id] as const;
const firstPage: RegistrationFilter = { status: "PENDING", page: 1, size: defaultPageSize, search: "" };

function pageQuery(client: QueryClient, id: number, filter: RegistrationFilter) {
    return {
        queryKey: [...requestsKey(id), filter],
        queryFn: ({ signal }: { signal: AbortSignal }) =>
            withAdminAccess(client, id, access => getRegistrationPage(access, filter, signal)),
        refetchInterval: 10_000,
        retry: false,
        gcTime: 0,
    };
}

export function useRegistrationRequests(user: User, open: boolean) {
    const client = useQueryClient();
    const [url, setUrl] = useSearchParams();
    const current = useMemo(() => open ? readRequests(url) : firstPage, [open, url]);
    const showRequests = open && current.status !== "APPROVED";
    const filter = showRequests ? { ...current, search: current.search.trim().replace(/^@+/, "") } : firstPage;
    const searching = useSearchDelay(filter.search);
    const query = useQuery({
        ...pageQuery(client, user.id, filter),
        enabled: user.role === "ADMIN" && !searching,
        placeholderData: (previous, previousQuery) =>
            previousQuery?.queryKey[1] === user.id ? previous : undefined,
    });
    const data = query.data;
    const local = showRequests && data && !data.paged ? filterGuests(data.rows, filter) : undefined;
    const count = data?.paged ? data.count : local?.count ?? 0;
    const pages = pageCount(count, filter.size);

    useEffect(() => {
        if (showRequests && data && !query.isPlaceholderData && current.page > pages) {
            setUrl(listUrl({ ...current, page: pages }), { replace: true });
        }
    }, [showRequests, current, data, query.isPlaceholderData, pages, setUrl]);

    return {
        filter: current, query, count: data && !query.isPlaceholderData ? count : undefined,
        rows: data?.paged ? data.rows : local?.rows,
        searching: searching || query.isPlaceholderData,
        pendingCount: data?.pendingCount,
        changeTab(status: RegistrationFilter["status"]) {
            setUrl(listUrl({ status, search: "", page: 1, size: current.size }));
        },
        setSearch(search: string) {
            setUrl(listUrl({ ...current, search, page: 1 }), { replace: true });
        },
        changePage(page: number, size: number) {
            setUrl(listUrl({ ...current, page, size }));
        },
    };
}

const submitDecision = {
    approve: approveRegistrationRequest,
    accept: acceptRejectedRegistration,
    reject: rejectRegistrationRequest,
};
export type RequestAction = keyof typeof submitDecision;
type Decision = Pick<RegistrationRequest, "id" | "username"> & (
    { action: "approve" | "accept"; role: AdmissionRole } | { action: "reject"; role?: never }
);

type DecisionResult = Awaited<ReturnType<typeof submitDecision[RequestAction]>>;

export function useRegistrationDecision(adminId: number, onResult: (result: DecisionResult, decision: Decision) => void,
    onFailure: (message: string) => void) {
    const client = useQueryClient();
    const queryKey = requestsKey(adminId);
    return useMutation({
        mutationFn: ({ id, action, role }: Decision) =>
            withAdminAccess(client, adminId, access => submitDecision[action](access, id, role)),
        onError: error => onFailure(error.message),
        onSuccess: async (result, decision) => {
            onResult(result, decision);
            await client.cancelQueries({ queryKey });
            if (result !== "missing") {
                client.setQueriesData<RegistrationPage>({ queryKey }, data => data && applyDecision(data, decision.id, result));
            }
            await Promise.all([
                client.invalidateQueries({ queryKey }),
                client.invalidateQueries({ queryKey: ["admin-users", adminId] }),
            ]);
        },
    });
}
