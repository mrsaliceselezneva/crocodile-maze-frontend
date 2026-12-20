import type { ReactNode } from "react";
import { items as text } from "@/i18n";
import ItemArtwork from "./ItemArtwork";
import type { GameItem } from "./item";
import "./ItemCard.css";

function translated(labels: Record<string, string>, code: string, fallback: string) {
    return Object.prototype.hasOwnProperty.call(labels, code) ? labels[code] : fallback;
}

type Props = { item: GameItem; badge?: ReactNode; footer?: ReactNode };

export default function ItemCard({ item, badge, footer }: Props) {
    const { category, rarity, equipment_slot, action_cost, damage, defense } = item;
    const type = category === "WEAPON" ? translated(text.weaponSizes, equipment_slot, text.categories.WEAPON)
        : category ? text.categories[category] : text.uncategorized;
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
                    <span>{type}</span>
                </div>
                <h3>{item.name || text.untitled}</h3>
                {item.description && <p>{item.description}</p>}
                <dl className="item-card__stats">
                    {category === "WEAPON" && <div><dt>{text.fields.damage}</dt><dd>{Number.isFinite(damage) ? damage : "—"}</dd></div>}
                    {category === "ARMOR" && <div><dt>{text.fields.defense}</dt><dd>{Number.isFinite(defense) ? defense : "—"}</dd></div>}
                    <div><dt>{text.actions}</dt><dd>{Number.isFinite(action_cost) ? action_cost : "—"}</dd></div>
                </dl>
                {effects.length > 0 && (
                    <ul>
                        {effects.map(({ code, value }) => (
                            <li key={code}>
                                {translated(text.effects, code, text.unknownEffect)} <b className={value < 0 ? "is-negative" : undefined}>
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
