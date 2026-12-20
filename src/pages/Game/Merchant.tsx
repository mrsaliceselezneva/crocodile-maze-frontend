import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { inventoryImage } from "@/api/inventory";
import Confirm from "@/components/Controls/Confirm";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import Search from "@/components/Controls/Search";
import ItemCard from "@/components/ItemCard/ItemCard";
import { displayItem } from "@/components/ItemCard/item";
import { useItemPicture } from "@/components/ItemCard/useItemPicture";
import { items, mazes } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { slotLabel } from "../Inventory/slots";
import { gameApi } from "./api";
import type { Offer, Shop } from "./model";
import type { Controls } from "./useRun";

type Location = { userId: number; assignment: number };
type Props = Location & Controls & { shop: Shop; coins: number; error: Error | null; log: string[] };

function MarketCard({ item, userId, assignment, children }: Location & { item: Offer; children: ReactNode }) {
    const client = useQueryClient();
    const key = item.slot ? ["inventory-image", userId, item.id] : ["offer-image", userId, assignment, item.id];
    const image = useItemPicture(key, item.has_image, signal => item.slot
        ? inventoryImage(client, userId, item.id, signal)
        : gameApi(client, userId).offerImage(assignment, item.id, signal));
    const card = displayItem({ ...item, image: item.has_image ? image.url : null });
    return <ItemCard item={card} footer={children} />;
}

export default function Merchant({ shop, coins, act, busy, error, log, userId, assignment }: Props) {
    const [open, setOpen] = useState(false);
    const [sell, setSell] = useState(false);
    const [search, setSearch] = useState("");
    const [selection, select] = useState<number>();
    const offers = (sell ? shop.sell : shop.buy).filter(item =>
        Object.prototype.hasOwnProperty.call(items.categories, item.category));
    const sale = sell && offers.find(item => item.id === selection);
    const term = search.trim().toLowerCase();
    const rows = offers.filter(item => item.name.toLowerCase().includes(term));
    const label = sell ? text.sell : text.buy;

    return <>
        <button type="button" className="maze-button maze-button--accent game-interact" disabled={busy}
            onClick={() => setOpen(true)} aria-haspopup="dialog">
            <Icon name="merchant" /> {text.trade}
        </button>
        {open && <Dialog title={mazes.types.MERCHANT} className="game-market" busy={busy}
            onClose={() => setOpen(false)} footer={<>
                <span className="game-coins" title={text.coins}><Icon name="coin" /> {coins}</span>
                <button type="button" className="maze-button" disabled={busy}
                    onClick={() => setOpen(false)}>{text.backToGame}</button>
            </>}>
            <div className="game-market__tools">
                {[false, true].map(selling => (
                    <button className="maze-button" type="button" key={String(selling)} disabled={busy}
                        aria-pressed={sell === selling} onClick={() => { setSearch(""); setSell(selling); }}>
                        {selling ? text.sell : text.buy}
                    </button>
                ))}
                {(offers.length > 6 || search) && <Search label={items.search} value={search} onChange={setSearch} />}
                {error ? <p className="maze-error" role="alert">{error.message}</p>
                    : log.length > 0 && <p role="status">{log[log.length - 1]}</p>}
            </div>
            {rows.length === 0 && <p>{term ? items.notFound : sell ? text.nothingToSell : text.nothingToBuy}</p>}
            <div className="game-market__grid">
                {rows.map(item => {
                    const affordable = sell || item.price <= coins;
                    return <MarketCard key={label + item.id} item={item} userId={userId} assignment={assignment}>
                        {item.slot && <span className="game-market__slot">{slotLabel(item.slot, item.size === "LARGE")}</span>}
                        <button className="maze-button" type="button" disabled={busy || !affordable}
                            aria-label={[label, item.name, item.price, text.coins].join(" · ")}
                            onClick={event => {
                                if (event.detail > 1) return;
                                if (sell) select(item.id);
                                else act({ action: "BUY", item_id: item.id });
                            }}>
                            {affordable ? label : text.poor}
                            <span className="game-coins"><Icon name="coin" /> {item.price}</span>
                        </button>
                    </MarketCard>;
                })}
            </div>
            {sale && <Confirm className="game-sale" title={text.confirmSale.replace("{name}", () => sale.name)}
                description={text.saleHint.replace("{price}", String(sale.price))} disabled={busy}
                onClose={() => select(undefined)} label={text.sell} onConfirm={() => {
                    select(undefined);
                    act({ action: "SELL", item_id: sale.id });
                }}>
                {sale.slot && <p>{slotLabel(sale.slot, sale.size === "LARGE")}</p>}
            </Confirm>}
        </Dialog>}
    </>;
}
