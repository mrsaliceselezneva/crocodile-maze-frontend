import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

export function useItemPicture(key: readonly unknown[], enabled: boolean, load: (signal: AbortSignal) => Promise<Blob>) {
    const [url, setUrl] = useState<string | null>(null);
    const query = useQuery({
        queryKey: key,
        enabled,
        queryFn: ({ signal }) => load(signal),
        networkMode: "always",
        staleTime: Infinity,
        gcTime: 15_000,
        retry: false,
    });
    useEffect(() => {
        if (!query.data) return;
        const preview = URL.createObjectURL(query.data);
        setUrl(preview);
        return () => URL.revokeObjectURL(preview);
    }, [query.data]);

    return { ...query, url: query.data ? url : null };
}
