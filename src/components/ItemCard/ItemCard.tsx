import type { ReactNode } from "react";
import { items as text } from "@/i18n";
import ItemArtwork from "./ItemArtwork";
import type { GameItem } from "./item";
import "./ItemCard.css";

function translated(labels: Record<string, string>, code: string) {
    return Object.prototype.hasOwnProperty.call(labels, code) ? labels[code] : code;
}

type Props = { item: GameItem; badge?: ReactNode; footer?: ReactNode };

export default function ItemCard({ item, badge, footer }: Props) {
    const { category, rarity, equipment_slot, is_equippable, max_stack } = item;
    const effects = item.effects.filter(effect => effect.code && Number.isFinite(effect.value));
    return (
        <article className="item-card" data-rarity={rarity}>
            <div className="item-card__art">
                <ItemArtwork item={item} />
                {badge && <div className="item-card__badge">{badge}</div>}
            </div>
            <div className="item-card__content">
                <div className="item-card__meta">
                    <span>{text.rarities[rarity]}</span>
                    <span>{is_equippable && equipment_slot ? translated(text.slots, equipment_slot) : text.categories[category]}</span>
                    {max_stack > 1 && <span title={text.fields.maxStack}>×{max_stack}</span>}
                </div>
                <h3>{item.name || text.untitled}</h3>
                {item.description && <p>{item.description}</p>}
                {effects.length > 0 && (
                    <ul>
                        {effects.map(({ code, value }, i) => (
                            <li key={i}>
                                {translated(text.effects, code)} <b className={value < 0 ? "is-negative" : undefined}>
                                    {value > 0 ? "+" : ""}{value}
                                </b>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {footer && <footer>{footer}</footer>}
        </article>
    );
}
