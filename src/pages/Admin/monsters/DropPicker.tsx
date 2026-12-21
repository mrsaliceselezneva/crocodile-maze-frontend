import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminRequest, type AdminPage } from "@/api/admin";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import Search from "@/components/Controls/Search";
import ItemArtwork from "@/components/ItemCard/ItemArtwork";
import { gameCategories } from "@/components/ItemCard/item";
import { common, items, monsters as text } from "@/i18n";
import { defaultPageSize } from "@/pagination";
import { useStoredImage } from "../catalog/useCatalogImage";
import type { Item } from "../items/model";
import { dropParams, readDrop } from "./model";
import { useSearchDelay } from "../useSearchDelay";

type Reward = ReturnType<typeof readDrop>;
type Props = {
    userId: number;
    boss: boolean;
    selected: number | null;
    onSelect: (item: Reward) => void;
    onClose: () => void;
};

function DropOption({ item, boss, userId, selected, onSelect }: Omit<Props, "onClose"> & { item: Reward }) {
    const image = useStoredImage("items", userId, item);
    return (
        <button className="monster-option" type="button" aria-pressed={selected === item.id}
            onClick={() => onSelect(item)}>
            <ItemArtwork item={{ ...item, image: image.url }} />
            <span>{item.name}
                <small>{items.rarities[item.rarity]} · {boss && item.category
                    ? (item.armor_part ? items.armorParts[item.armor_part] : gameCategories[item.category])
                    : `${text.fields.drop_chance} ${item.chance}%`} · #{item.id}</small>
            </span>
            {selected === item.id && <Icon name="check" />}
        </button>
    );
}

export default function DropPicker({ userId, boss, selected, onSelect, onClose }: Props) {
    const client = useQueryClient();
    const [filter, setFilter] = useState({ search: "", page: 1, size: defaultPageSize });
    const waiting = useSearchDelay(filter.search.trim());
    const query = useQuery({
        queryKey: ["admin-items", userId, boss ? "boss" : "mimic", filter],
        queryFn: async ({ signal }) => {
            const query = dropParams(filter, boss);
            const page = await adminRequest<AdminPage<Item>>(client, userId, "items", { query, signal });
            return { count: page.count, results: page.results.map(item => readDrop(item, boss)) };
        },
        enabled: !waiting,
        retry: false,
        gcTime: 0,
        networkMode: "always",
    });
    return (
        <Dialog className="monster-picker" title={boss ? text.chooseReward : text.dropItem} onClose={onClose}
            footer={<Pagination page={filter.page} size={filter.size} total={query.data?.count}
                onChange={(page, size) => setFilter({ ...filter, page, size })} />}>
            <Search label={text.search} value={filter.search} maxLength={300}
                onChange={search => setFilter({ ...filter, page: 1, search })} />
            {waiting || query.isPending ? <p role="status">{common.loading}</p>
                : query.error ? <p role="alert" className="maze-error">{query.error.message}
                    <button className="maze-button" type="button" onClick={() => void query.refetch()}>{common.retry}</button>
                </p>
                : query.data.results.length === 0 ? <p>{filter.search.trim() ? items.notFound
                    : boss ? text.noRewards : text.noItems}</p>
                : query.data.results.map(item => (
                    <DropOption key={item.id} item={item} userId={userId} boss={boss}
                        selected={selected} onSelect={onSelect} />
                ))}
        </Dialog>
    );
}
