import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import ItemCard from "@/components/ItemCard/ItemCard";
import { displayItem, gameCategories } from "@/components/ItemCard/item";
import { useItemPicture } from "@/components/ItemCard/useItemPicture";
import { mazes } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { gameApi } from "./api";
import type { Shop } from "./model";
import type { Controls } from "./useRun";

type Location = { userId: number; assignment: number };
type Props = Location & Controls & { shop: Shop; coins: number; error: Error | null; log: string[] };
type CardProps = Location & Controls & { item: Shop["buy"][number]; coins: number };

function MarketCard({ item, userId, assignment, coins, busy, act }: CardProps) {
    const client = useQueryClient();
    const key = ["offer-image", userId, assignment, item.id];
    const image = useItemPicture(key, item.has_image, signal =>
        gameApi(client, userId).offerImage(assignment, item.id, signal));
    const card = displayItem({
        ...item, image: item.has_image ? image.url : null,
        description: item.category === "CONSUMABLE" ? text.potionSpace[item.size] :
            item.category === "SPELL" ? [text.spellSpace[item.size], item.description].filter(Boolean).join("\n") : item.description,
    });
    const sold = !item.remaining;
    const affordable = item.price <= coins;
    const label = sold ? text.soldOut : affordable ? text.buy : text.poor;
    return <ItemCard item={card} footer={<>
        {!sold && <span className="game-market__stock">{text.remaining} · {item.remaining}</span>}
        <button className="maze-button" type="button" disabled={busy || sold || !affordable}
            aria-label={[label, item.name, item.price, text.coins, text.offerNumber + (item.offer_index + 1)].join(" · ")}
            onClick={event => {
                if (event.detail <= 1) act({ action: "BUY", item_id: item.id, offer_index: item.offer_index });
            }}>
            {label}
            <span className="game-coins"><Icon name="coin" /> {item.price}</span>
        </button>
    </>} />;
}

export function MarketGrid({ shop, ...controls }: Omit<Props, "error" | "log">) {
    const offers = shop.buy.filter(item => Object.prototype.hasOwnProperty.call(gameCategories, item.category));
    if (!offers.length) return <p>{text.nothingToBuy}</p>;
    return <div className="game-market__grid">
        {offers.map(item => <MarketCard key={item.offer_index} item={item} {...controls} />)}
    </div>;
}

export default function Merchant({ shop, error, log, ...controls }: Props) {
    const [open, setOpen] = useState(false);
    return <>
        <button type="button" className="maze-button maze-button--accent game-interact" disabled={controls.busy}
            onClick={() => setOpen(true)} aria-haspopup="dialog">
            <Icon name="merchant" /> {text.trade}
        </button>
        {open && <Dialog title={mazes.types.MERCHANT} className="game-market" busy={controls.busy}
            onClose={() => setOpen(false)} footer={<>
                <span className="game-coins" title={text.coins}><Icon name="coin" /> {controls.coins}</span>
                <button type="button" className="maze-button" disabled={controls.busy}
                    onClick={() => setOpen(false)}>{text.backToGame}</button>
            </>}>
            <div className="game-market__tools">
                <p>{text.shopRefresh}</p>
                {error ? <p className="maze-error" role="alert">{error.message}</p>
                    : log.length > 0 && <p role="status">{log[log.length - 1]}</p>}
            </div>
            <MarketGrid shop={shop} {...controls} />
        </Dialog>}
    </>;
}
