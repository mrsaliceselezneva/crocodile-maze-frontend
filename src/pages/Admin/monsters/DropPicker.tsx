import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminRequest, type AdminPage } from "@/api/admin";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import Search from "@/components/Controls/Search";
import ItemArtwork from "@/components/ItemCard/ItemArtwork";
import { common, items, monsters as text } from "@/i18n";
import { defaultPageSize } from "@/pagination";
import { useStoredImage } from "../catalog/useCatalogImage";
import { listParams, readItem, type Item } from "../items/model";
import { useSearchDelay } from "../useSearchDelay";

type Props = {
    userId: number;
    selected: number | null;
    onSelect: (item: Item) => void;
    onClose: () => void;
};

function DropOption({ item, userId, selected, onSelect }: Omit<Props, "onClose"> & { item: Item }) {
    const image = useStoredImage("items", userId, item);
    return (
        <button className="monster-option" type="button" aria-pressed={selected === item.id}
            onClick={() => onSelect(item)}>
            <ItemArtwork item={{ ...item, image: image.url }} />
            <span>{item.name}
                <small>{item.category ? items.categories[item.category] : items.uncategorized}
                    {" · "}{items.rarities[item.rarity]} · #{item.id}</small>
            </span>
            {selected === item.id && <Icon name="check" />}
        </button>
    );
}

export default function DropPicker({ userId, selected, onSelect, onClose }: Props) {
    const client = useQueryClient();
    const [filter, setFilter] = useState({ search: "", page: 1, size: defaultPageSize });
    const waiting = useSearchDelay(filter.search.trim());
    const query = useQuery({
        queryKey: ["admin-items", userId, "mimic", filter],
        queryFn: async ({ signal }) => {
            const query = listParams(filter);
            query.set("is_active", "true");
            query.set("ordering", "name");
            const page = await adminRequest<AdminPage<Item>>(client, userId, "items", { query, signal });
            return { count: page.count, results: page.results.map(readItem) };
        },
        enabled: !waiting,
        retry: false,
        gcTime: 0,
        networkMode: "always",
    });
    return (
        <Dialog className="monster-picker" title={text.dropItem} onClose={onClose}
            footer={<Pagination page={filter.page} size={filter.size} total={query.data?.count}
                onChange={(page, size) => setFilter({ ...filter, page, size })} />}>
            <Search label={text.search} value={filter.search} maxLength={300}
                onChange={search => setFilter({ ...filter, page: 1, search })} />
            {waiting || query.isPending ? <p role="status">{common.loading}</p>
                : query.error ? <p role="alert" className="maze-error">{query.error.message}
                    <button className="maze-button" type="button" onClick={() => void query.refetch()}>{common.retry}</button>
                </p>
                : query.data.results.length === 0 ? <p>{filter.search.trim() ? items.notFound : text.noItems}</p>
                : query.data.results.map(item => (
                    <DropOption key={item.id} item={item} userId={userId} selected={selected} onSelect={onSelect} />
                ))}
        </Dialog>
    );
}
