import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import Icon from "@/components/Controls/Icon";
import BattleCards, { Speed } from "./BattleCards";
import AttackArt from "./AttackArt";
import { useItemPicture } from "@/components/ItemCard/useItemPicture";
import MonsterArt from "@/components/MonsterCard/MonsterArt";
import { behaviorOf, canRoam, chanceLabel } from "@/components/MonsterCard/monster";
import { items, mazes, monsters } from "@/i18n";
import { statKeys, statNames } from "@/components/combatStats";
import text from "@/i18n/ru/game.json";
import { gameApi } from "./api";
import { effectText, groupPotions, type Battle, type Encounter, type Hero } from "./model";
import type { Controls } from "./useRun";
import "./Adventure.css";

function Vitals({ hp, max, defense }: { hp: number; max: number; defense: number }) {
    return <span className="game-vitals">
        <span title={text.health} aria-label={text.health + " " + hp + " / " + max}>
            <Icon name="heart" /> {hp} / {max}
        </span>
        <span title={text.defense} aria-label={text.defense + " " + (10 + defense)}><Icon name="shield" /> {10 + defense}</span>
    </span>;
}

export function Enemy({ enemy, battle, userId, assignment, position }: {
    enemy: Encounter; battle: Battle; userId: number; assignment: number; position: number;
}) {
    const api = gameApi(useQueryClient(), userId);
    const image = useItemPicture(["enemy-image", userId, assignment, position, enemy.name, enemy.intelligence], enemy.has_image,
        signal => api.enemyImage(assignment, signal));
    const behavior = behaviorOf(enemy);
    const next = enemy.attacks[battle.attack_index];
    return <details className="game-enemy">
        <summary title={text.enemyDetails}>
            <span className="battle-portrait">
                <span className="game-enemy__art">
                    <MonsterArt kind={enemy.kind} intelligence={enemy.intelligence} image={enemy.has_image ? image.url : null} />
                </span>
                <span className="battle-portrait__name">{enemy.name}</span>
                <Vitals hp={battle.health} max={enemy.health} defense={battle.defense} />
                <span className="battle-portrait__info" aria-label={text.enemyDetails}>i</span>
            </span>
            {next && <span className="battle-intent">
                <span className="battle-intent__back" />
                <span className="battle-intent__back" />
                <span className="battle-intent__face">
                    <Speed speed={next.speed} />
                    <AttackArt effect={next.effect} />
                    <span className="battle-card__text">
                        <strong>{next.effect === "COLD_DAMAGE" || next.effect === "POISON"
                            ? text.shortEffects[next.effect] : monsters.effects[next.effect]}</strong>
                        <span>{effectText(next.value, next.effect)}</span>
                    </span>
                </span>
            </span>}
        </summary>
        <div className="battle-information game-panel">
            <h3>{text.enemyDetails}</h3>
            <p>{text.fight} · {behavior === "MIMIC" ? mazes.mimic : monsters.intelligence[behavior]}
                {canRoam(behavior) && <> · {monsters.fields.radius} {enemy.radius}</>}
            </p>
            <p>{battle.monster_first ? text.monsterFirst : text.playerFirst}</p>
            <p>{statKeys.map(key => items.stats[key] + " " + enemy[key]).join(" · ")}</p>
            <p className="game-note">{monsters.behavior[behavior]}
                {behavior === "SMART" && battle.learned && <strong className="game-learned" role="status">
                    <Icon name="brain" /> {text.learned}
                </strong>}
            </p>
            {next && <div className="game-intent">
                <div>
                    <span>{text.nextAction}</span>
                    <strong>{monsters.effects[next.effect]} · {next.value}</strong>
                    {!!next.allowed_stats?.length && <span>{statNames(next.allowed_stats)}</span>}
                    {next.description && <span>{next.description}</span>}
                </div>
                <div>
                    <span>{text.cost}</span>
                    <strong>{next.speed} <Speed speed={next.speed} /></strong>
                </div>
            </div>}
            {enemy.attacks.length > 0 && <div className="game-chances">
                <p className="game-note">{text.nextChances}</p>
                <ul>
                    {enemy.attacks.map((action, i) => <li key={i} title={action.description}>
                        <Speed speed={action.speed} /> {monsters.effects[action.effect]} {action.value} <b>{chanceLabel(battle.chances[i])}</b>
                    </li>)}
                </ul>
            </div>}
            {enemy.attacks.map((action, i) => <p key={i}>
                <Speed speed={action.speed} /> {monsters.effects[action.effect]} · {action.value}
                {action.description && <span className="game-note"> · {action.description}</span>}
            </p>)}
            <p>{text.loot} · <span className="game-coins"><Icon name="coin" /> {enemy.coins}</span>
                {enemy.drop_item_name && <> · {enemy.drop_item_available
                    ? `${enemy.drop_item_name} · ${enemy.drop_chance}%` : mazes.dropUnavailable}</>}
            </p>
            {behavior !== "SMART" && <p className="game-note">{text.ordinaryChances}</p>}
            <p className="game-note">{text.speedHint}</p>
            <p className="game-note">{text.dieRule}</p>
            <p className="game-note">{text.dodge} · {text.dodgeHint} {text.flee} · {text.fleeHint}</p>
        </div>
    </details>;
}

export function Player({ hero, battle, userId, assignment, ...controls }: Controls & {
    hero: Hero; battle: Battle | null; userId: number; assignment: number;
}) {
    if (!battle) {
        if (hero.health >= hero.max_health || !hero.potions.length) return null;
        return <div className="game-player game-potions">
            {groupPotions(hero.potions).map(potion => <button key={potion.id}
                type="button" className="maze-button game-choice" data-action="USE" disabled={controls.busy}
                onClick={event => {
                    if (event.detail <= 1) controls.act({ action: "USE", item_id: potion.id });
                }}>
                <span>
                    <strong>{potion.name}{potion.count > 1 && <> ×{potion.count}</>}</strong>
                    <small>{text.potionSource[potion.source]}</small>
                    {potion.description && <small>{potion.description}</small>}
                </span>
                <span>
                    <b>{text.use}</b>
                    <small>{text.health} {potion.value} <Speed speed={1} /></small>
                </span>
            </button>)}
        </div>;
    }
    return <section className="battle-player">
        <div className="battle-turn" role="status">
            <div className="battle-round">
                <span>{text.round} {battle.round} · {text.you}</span>
                <strong aria-label={text.points + " " + battle.remaining + " / 2"}>
                    <Speed speed={battle.remaining} /> {battle.remaining} / 2
                </strong>
            </div>
            <span className="battle-arrow" aria-hidden="true" />
            <Vitals hp={hero.health} max={hero.max_health} defense={hero.defense} />
        </div>
        <BattleCards userId={userId} hero={hero} battle={battle} {...controls} />
        <div className="battle-links">
            <Link to="/backpack" state={{ assignment }}>{text.viewGear}</Link>
            {battle.remaining === 1 && <button className="maze-button maze-button--quiet" type="button"
                onClick={() => controls.act({ action: "END_TURN" })} disabled={controls.busy}>{text.endTurn}</button>}
        </div>
    </section>;
}

export function Journal({ log, event }: { log: string[]; event: string | null }) {
    const panel = useRef<HTMLElement>(null);
    const victory = event === "VICTORY", death = event === "DEATH", camp = event === "CAMP";
    useEffect(() => {
        if ((victory || death) && panel.current && panel.current.getBoundingClientRect().top < 0) {
            panel.current.scrollIntoView({ block: "start" });
        }
    }, [victory, death]);
    if (!log.length && !victory && !death && !camp) return null;
    return <section role="status" ref={panel} className="game-panel game-journal" data-event={event}>
        <h3>{victory ? <><Icon name="treasure" /> {text.victory}</> : death ? <><Icon name="heart" /> {text.death}</>
            : camp ? <><Icon name="camp" /> {text.campReached}</> : text.journal}</h3>
        {log.map((entry, i) => <p key={i}>{entry}</p>)}
    </section>;
}
