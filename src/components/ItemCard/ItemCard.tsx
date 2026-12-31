import type { ReactNode } from "react";
import { statNames } from "@/components/combatStats";
import { items as text } from "@/i18n";
import ItemArtwork from "./ItemArtwork";
import ItemMarks from "./ItemMarks";
import { gameCategories, hasDamage, hasDefense, magicHint, magicLabel, automaticSpell, weaponStats, type GameItem } from "./item";
import "./ItemCard.css";

function translated(labels: Record<string, string>, code: string, fallback: string) {
    return Object.prototype.hasOwnProperty.call(labels, code) ? labels[code] : fallback;
}

type Props = { item: GameItem; badge?: ReactNode; footer?: ReactNode };

export default function ItemCard({ item, badge, footer }: Props) {
    const { category, rarity, damage, defense } = item;
    const stat = hasDamage(category) ? damage : defense;
    const attack = weaponStats(item);
    const automatic = automaticSpell(item.magic_effect);
    const effects = item.effects.filter(effect => effect.code && Number.isFinite(effect.value));
    return (
        <article className="item-card" data-rarity={rarity}>
            <div className="item-card__art">
                <ItemArtwork item={item} />
                <ItemMarks item={item} />
                {badge && <div className="item-card__badge">{badge}</div>}
            </div>
            <div className="item-card__content">
                <div className="item-card__meta">
                    {category !== "TENT" && <span>{text.rarities[rarity]}</span>}
                    {item.armor_part && <span>{text.armorParts[item.armor_part]}</span>}
                    <span>{category ? gameCategories[category] : text.uncategorized}</span>
                </div>
                <h3>{item.name || text.untitled}</h3>
                {item.description && <p>{item.description}</p>}
                {!automatic && (hasDamage(category) || hasDefense(category)) && (
                    <dl className="item-card__stats">
                        <dt>{hasDamage(category) ? text.fields.damage : text.fields.defense}</dt>
                        <dd>{Number.isFinite(stat) ? stat : "—"}</dd>
                    </dl>
                )}
                {automatic && <p>{item.magic_effect === "GUIDANCE" ? text.outOfCombat : text.noRoll}</p>}
                {!automatic && attack.length > 0 && <p title={text.allowedStatsHint}>
                    {text.fields.allowed_stats} · <b>{statNames(attack)}</b>
                </p>}
                {(!!item.mana_cost || item.magic_effect === "FORGED") && <p className="item-card__magic"><b>{magicLabel(item)}</b>
                    {item.magic_effect && <><br />{magicHint(item.magic_effect)}</>}
                </p>}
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
