import type { ReactNode } from "react";
import { statKeys, statNames } from "@/components/combatStats";
import Icon from "@/components/Controls/Icon";
import { Hourglass } from "@/components/ItemCard/ItemMarks";
import { items, monsters as text } from "@/i18n";
import Intelligence from "./Intelligence";
import MonsterArt from "./MonsterArt";
import { actionChances, behaviorOf, canRoam, chanceLabel, defaultAttackStats, type GameMonster } from "./monster";
import "../ItemCard/ItemCard.css";
import "./MonsterCard.css";

const stat = (value: number) => Number.isFinite(value) ? value : "—";

type Props = { monster: GameMonster; image: string | null; footer?: ReactNode; compact?: boolean };

export default function MonsterCard({ monster, image, footer, compact }: Props) {
    const { name, description, kind, intelligence, health, coins, defense, attacks } = monster;
    const mimic = kind === "MIMIC";
    const behavior = behaviorOf(monster);
    const boss = behavior === "BOSS";
    const chances = actionChances(attacks);
    return (
        <article className={"item-card monster-card" + (compact ? " monster-card--compact" : "")}
            data-kind={kind} data-behavior={behavior} aria-label={compact ? name : undefined}>
            <div className="item-card__art">
                <MonsterArt image={image} kind={kind} intelligence={intelligence} />
            </div>
            <div className="item-card__content">
                <div className="item-card__meta">
                    <span title={text.behavior[behavior]}>
                        <Intelligence value={behavior} />{mimic ? text.kinds.MIMIC : text.intelligence[intelligence]}
                    </span>
                    {canRoam(behavior) && <span title={text.radiusDescription}>
                        {text.fields.radius} {stat(monster.radius)}
                    </span>}
                    {mimic && <span>{text.intelligence.STATIC}</span>}
                </div>
                {!compact && <h3>{name.trim() || text.untitled}</h3>}
                {!compact && description && <p>{description}</p>}
                <div className="monster-card__stats">
                    <span title={text.fields.health} role="img" aria-label={text.fields.health + " " + stat(health)}>
                        <Icon name="heart" />{stat(health)}</span>
                    <span title={text.fields.defense} role="img" aria-label={text.fields.defense + " " + stat(defense)}>
                        <Icon name="shield" />{stat(defense)}</span>
                    <span title={text.fields.coins} role="img" aria-label={text.fields.coins + " " + stat(coins)}>
                        <Icon name="coin" />{stat(coins)}</span>
                </div>
                <div className="monster-card__attributes">
                    {statKeys.map(key => <span key={key}>{items.stats[key]} <b>{stat(monster[key])}</b></span>)}
                    {boss && <span className="monster-card__turn"><Hourglass />{text.bossTurn}</span>}
                </div>
                <ul>
                    {attacks.map(({ effect, value, speed, description, allowed_stats }, index) => {
                        const hint = items.actionHints[speed === 1 ? "QUICK" : "FULL"];
                        const stats = allowed_stats ?? defaultAttackStats(effect);
                        return (
                            <li key={index}>
                                <span>{text.effects[effect]} <b>{stat(value)}</b></span>
                                <span className="monster-time" role="img" aria-label={hint} title={hint}>
                                    <Hourglass />{speed === 2 && <Hourglass />}
                                </span>
                                <span className="monster-card__chance" title={text.initialChance}>
                                    {chanceLabel(chances[index])}
                                </span>
                                {stats.length > 0 && <small>{statNames(stats)}</small>}
                                {description && <small>{description}</small>}
                            </li>
                        );
                    })}
                </ul>
                {boss && <div className="monster-card__points">{text.fields.points} <b>+{stat(monster.points)}</b></div>}
                {(mimic || boss) && (
                    <div className="monster-card__loot">
                        <Icon name="chest" />
                        <span>{monster.drop_item_name || (boss ? text.bossReward : text.fields.drop_item_id)}
                            {mimic && monster.drop_item_available && <small>{text.mimicChance}</small>}
                        </span>
                        <b>{monster.drop_item_available ? `${stat(monster.drop_chance)}%` : "—"}</b>
                    </div>
                )}
                {(mimic || boss) && monster.drop_item_id && !monster.drop_item_available &&
                    <p>{boss ? text.unavailableReward : text.unavailable}</p>}
            </div>
            {footer && <footer>{footer}</footer>}
        </article>
    );
}
