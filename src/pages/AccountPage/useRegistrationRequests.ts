import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
    acceptRejectedRegistration, approveRegistrationRequest, getRegistrationPage, registrationPageSize,
    rejectRegistrationRequest,
    type RegistrationFilter, type RegistrationPage, type RegistrationRequest, type User,
} from "@/api/auth";
import { withAdminAccess } from "@/auth/session";
import { applyDecision, filterGuests } from "./studentList";

const requestsKey = (id: number) => ["registration-requests", id] as const;
const firstPage: RegistrationFilter = { status: "PENDING", page: 1, search: "" };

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
    const [filter, setFilter] = useState(firstPage);
    const admin = user.role === "ADMIN";
    const filtered = open && (filter.status !== "PENDING" || filter.page !== 1 || !!filter.search);

    const base = useQuery({
        ...pageQuery(client, user.id, firstPage),
        enabled: query => admin && !(filtered && query.state.data?.paged),
    });
    const remote = admin && filtered && !!base.data?.paged;
    const selected = useQuery({ ...pageQuery(client, user.id, filter), enabled: remote });
    const query = remote ? selected : base;
    const data = query.data;
    const local = open && data && !data.paged ? filterGuests(data.rows, filter) : undefined;
    const count = data?.paged ? data.count : local?.count ?? 0;
    const pages = Math.max(1, Math.ceil(count / registrationPageSize));

    useEffect(() => {
        if (!open) setFilter(firstPage);
        else if (data && filter.page > pages) setFilter(current => ({ ...current, page: pages }));
    }, [data, open, filter.page, pages]);

    return {
        filter, setFilter, query, pages, rows: data?.paged ? data.rows : local?.rows,
        pendingCount: data?.pendingCount ?? base.data?.pendingCount,
        paged: !!base.data?.paged,
    };
}

const submitDecision = {
    approve: approveRegistrationRequest,
    accept: acceptRejectedRegistration,
    reject: rejectRegistrationRequest,
};
export type RequestAction = keyof typeof submitDecision;
type Decision = Pick<RegistrationRequest, "id" | "username"> & { action: RequestAction };

export function useRegistrationDecision(adminId: number) {
    const client = useQueryClient();
    const queryKey = requestsKey(adminId);
    return useMutation({
        mutationFn: ({ id, action }: Decision) =>
            withAdminAccess(client, adminId, access => submitDecision[action](access, id)),
        onSuccess: async (result, { id }) => {
            await client.cancelQueries({ queryKey });
            if (result !== "missing") {
                client.setQueriesData<RegistrationPage>({ queryKey }, data => data && applyDecision(data, id, result));
            }
            await Promise.all([
                client.invalidateQueries({ queryKey }),
                client.invalidateQueries({ queryKey: ["admin-users", adminId] }),
            ]);
        },
    });
}
