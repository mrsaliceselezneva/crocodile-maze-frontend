import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminImage } from "@/api/admin";
import type { CatalogResource, StoredTemplate } from "./requests";

export function useStoredImage(resource: CatalogResource, userId: number, item?: StoredTemplate) {
    const client = useQueryClient();
    const [url, setUrl] = useState<string | null>(null);
    const query = useQuery({
        queryKey: [`admin-${resource}-image`, userId, item?.id, item?.updated_at],
        enabled: !!item?.image,
        queryFn: ({ signal }) => adminImage(client, userId, `${resource}/${item?.id}/image`, signal),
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

export function useCatalogImage(resource: CatalogResource, userId: number, item?: StoredTemplate) {
    const original = useStoredImage(resource, userId, item);
    const [file, setFile] = useState<File | null>();
    const [url, setUrl] = useState<string | null>(null);
    const [invalid, setInvalid] = useState(false);
    const [reading, setReading] = useState(false);
    const selection = useRef(0);

    useEffect(() => () => { selection.current++; }, []);

    useEffect(() => () => {
        if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
    }, [url]);

    async function choose(next: File | null) {
        const revision = ++selection.current;
        setInvalid(false);
        if (!next) {
            setReading(false);
            setUrl(null);
            setFile(null);
            return;
        }
        if (!["image/png", "image/jpeg", "image/webp"].includes(next.type) || next.size > 5 * 1024 * 1024) {
            setReading(false);
            setInvalid(true);
            return;
        }
        const preview = URL.createObjectURL(next);
        const image = new Image();
        image.src = preview;
        setReading(true);
        try {
            await image.decode();
            if (Math.max(image.naturalWidth, image.naturalHeight) > 4096) throw new RangeError();
            if (revision !== selection.current) URL.revokeObjectURL(preview);
            else {
                setUrl(preview);
                setFile(next);
            }
        } catch {
            URL.revokeObjectURL(preview);
            if (revision === selection.current) setInvalid(true);
        } finally {
            if (revision === selection.current) setReading(false);
        }
    }

    return {
        file, invalid, reading, choose, original,
        url: file === undefined ? original.url : url,
        useOriginal: file === undefined && !!item?.image,
    };
}
