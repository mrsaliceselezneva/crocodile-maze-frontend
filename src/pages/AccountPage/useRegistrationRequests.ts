import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { approveRegistrationRequest, getRegistrationRequests, type RegistrationRequest, type User } from "@/api/auth";
import { withAdminAccess } from "@/auth/session";

const requestsKey = (id: number) => ["registration-requests", id] as const;

export function useRegistrationRequests(user: User) {
    const client = useQueryClient();
    return useQuery({
        queryKey: requestsKey(user.id),
        enabled: user.role === "ADMIN",
        queryFn: ({ signal }) => withAdminAccess(client, user.id, access => getRegistrationRequests(access, signal)),
        refetchInterval: 10_000,
        retry: false,
        gcTime: 0,
    });
}

export function useApproveRegistration(adminId: number) {
    const client = useQueryClient();
    const queryKey = requestsKey(adminId);
    return useMutation({
        mutationFn: ({ id }: Pick<RegistrationRequest, "id" | "username">) =>
            withAdminAccess(client, adminId, access => approveRegistrationRequest(access, id)),
        onSuccess: async (_, { id }) => {
            await client.cancelQueries({ queryKey });
            client.setQueryData<RegistrationRequest[]>(queryKey, rows => rows?.filter(row => row.id !== id));
            void client.invalidateQueries({ queryKey });
        },
    });
}
