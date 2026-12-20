import type { ReactNode } from "react";
import Icon from "@/components/Controls/Icon";
import { language, monsters as text } from "@/i18n";
import Intelligence from "./Intelligence";
import MonsterArt from "./MonsterArt";
import type { GameMonster } from "./monster";
import "./MonsterCard.css";

const plural = new Intl.PluralRules(language);
const stat = (value: number) => Number.isFinite(value) ? value : "—";

type Props = {
    monster: GameMonster;
    image: string | null;
    imageField?: ReactNode;
    footer?: ReactNode;
};

export default function MonsterCard({ monster, image, imageField, footer }: Props) {
    const { name, description, kind, intelligence, health, coins, defense, attacks } = monster;
    const coinUnit = text.coins[plural.select(coins) as keyof typeof text.coins] ?? text.coins.other;
    return (
        <article className="monster-card">
            <div className="monster-card__picture">
                <MonsterArt image={image} kind={kind} />
                {imageField}
            </div>
            {imageField && <p className="monster-card__caption">{text.preview}</p>}
            <h2>{name.trim() || text.untitled}</h2>
            <div className="monster-card__line">
                <span><Intelligence value={intelligence} />{text.intelligence[intelligence]}</span>
                {kind === "MIMIC" && <span><Icon name="chest" />{text.kinds.MIMIC}</span>}
            </div>
            <div className="monster-card__line">
                <span><Icon name="heart" />{stat(health)} {text.health}</span>
                <span><Icon name="coin" />{stat(coins)} {coinUnit}</span>
                <span title={text.fields.defense}><Icon name="shield" />{text.effects.DEFENSE} {stat(defense)}</span>
            </div>
            {description && <p className="monster-card__description">{description}</p>}
            <ul className="monster-card__actions">
                {attacks.map(({ name, effect, value, speed }, index) => (
                    <li key={index}>
                        <span>{name || "—"}</span>
                        <span><Icon name={effect === "DAMAGE" ? "sword" : "shield"} />{text.effects[effect]} <b>{stat(value)}</b></span>
                        <span title={text.fields.speed} aria-label={`${text.fields.speed} ${stat(speed)}`}>
                            <Icon name="speed" /><b>{stat(speed)}</b>
                        </span>
                    </li>
                ))}
            </ul>
            {kind === "MIMIC" && (
                <div className="monster-card__loot">
                    <div><Icon name="chest" />{monster.drop_item_name || text.fields.drop_item_id}
                        <b>{stat(monster.drop_chance)}%</b>
                    </div>
                    {monster.drop_item_id && !monster.drop_item_available && <p>{text.unavailable}</p>}
                </div>
            )}
            {footer && <footer>{footer}</footer>}
        </article>
    );
}
