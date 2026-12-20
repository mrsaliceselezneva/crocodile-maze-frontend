import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import Icon from "@/components/Controls/Icon";
import { Symbols } from "@/components/ItemCard/ItemMarks";
import { useItemPicture } from "@/components/ItemCard/useItemPicture";
import MonsterArt from "@/components/MonsterCard/MonsterArt";
import { behaviorOf, canRoam, chanceLabel } from "@/components/MonsterCard/monster";
import { items, mazes, monsters } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { gameApi } from "./api";
import { groupPotions, type Battle, type Encounter, type Hero, type Option } from "./model";
import type { Controls } from "./useRun";
import "./Adventure.css";

function Vitals({ hp, max, defense, coins }: { hp: number; max: number; defense: number; coins?: number }) {
    return <div className="game-vitals">
        <div>
            <span title={text.health}><Icon name="heart" /> {hp} / {max}</span>
            <span title={text.defense} aria-label={text.defense + " " + defense}><Icon name="shield" /> {defense}</span>
            {coins !== undefined && <span className="game-coins" title={text.coins} aria-label={text.coins + " " + coins}>
                <Icon name="coin" /> {coins}
            </span>}
        </div>
        <meter aria-label={text.health} min={0} max={max} value={hp} />
    </div>;
}

function Speed({ speed }: { speed: number }) {
    const label = speed === 2 ? items.actionHints.FULL : items.actionHints.QUICK;
    return <span className="game-speed" role="img" aria-label={label} title={label}>
        <Symbols kind="action" double={speed === 2} />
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
    return <section className="game-enemy game-panel">
        <div className="game-enemy__heading">
            <div className="game-enemy__art">
                <MonsterArt kind={enemy.kind} intelligence={enemy.intelligence} image={enemy.has_image ? image.url : null} />
            </div>
            <div>
                <span className="game-note">{text.fight} · {behavior === "MIMIC" ? mazes.mimic : monsters.intelligence[behavior]}
                    {canRoam(behavior) && <> · {monsters.fields.radius} {enemy.radius}</>}
                </span>
                <h2>{enemy.name}</h2>
                <Vitals hp={battle.health} max={enemy.health} defense={battle.defense} />
            </div>
        </div>
        <p className="game-note">{monsters.behavior[behavior]}
            {behavior === "SMART" && battle.learned && <strong className="game-learned" role="status">
                <Icon name="brain" /> {text.learned}
            </strong>}
        </p>
        {next && <div className="game-intent">
            <div>
                <span>{text.nextAction}</span>
                <strong>{monsters.effects[next.effect]} · {next.value}</strong>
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
        <details>
            <summary>{text.enemyDetails}</summary>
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
        </details>
    </section>;
}

function Choices({ options, action, busy, act, remaining = 2 }: Controls & {
    options: (Option & { count?: number })[]; action: "ATTACK" | "USE" | "GUARD"; remaining?: number;
}) {
    const guard = action === "GUARD";
    const attack = action === "ATTACK";
    return options.map(option => <button type="button" className="maze-button game-choice"
        key={option.id} data-action={action} disabled={busy || option.speed > remaining}
        title={option.speed > remaining ? text.quickOnly : undefined}
        onClick={event => { if (event.detail <= 1) act({ action, item_id: option.id }); }}>
        <span>
            <strong>{option.name}{(option.count ?? 1) > 1 && <> ×{option.count}</>}</strong>
            {option.description && <small>{option.description}</small>}
        </span>
        <span>
            <b>{attack ? text.attack : guard ? text.guard : text.use}</b>
            <small>{attack ? items.fields.damage : guard ? text.defense : text.health} {option.value} <Speed speed={option.speed} /></small>
        </span>
    </button>);
}

export function Player({ hero, battle, ...controls }: Controls & { hero: Hero; battle: Battle | null }) {
    const fighting = !!battle;
    const full = hero.health >= hero.max_health;
    return <section className="game-panel game-player">
        {battle ? <div className="game-round" role="status">
            <h3>{text.round} {battle.round} · {text.you}</h3>
            <strong>{text.points} {battle.remaining} / 2 <Speed speed={battle.remaining} /></strong>
        </div> : <h3>{text.hero}</h3>}
        <Vitals hp={hero.health} max={hero.max_health} defense={hero.defense} coins={hero.coins} />
        {battle && <span className="game-note">{battle.remaining === 1 ? text.quickOnly :
            battle.monster_first ? text.monsterFirst : text.playerFirst}</span>}
        {battle && <Choices remaining={battle.remaining} options={hero.weapons} action="ATTACK" {...controls} />}
        {battle && <Choices remaining={battle.remaining} options={hero.shields} action="GUARD" {...controls} />}
        {battle && hero.swaps.length > 0 && <>
            <span className="game-note">{text.equip}</span>
            {hero.swaps.map(swap => <button key={swap.item_id + "-" + swap.hand_id}
                className="maze-button game-choice" type="button" data-action="SWAP" disabled={controls.busy}
                onClick={event => {
                    if (event.detail <= 1) controls.act({ action: "SWAP", item_id: swap.item_id, hand_id: swap.hand_id });
                }}>
                <span>
                    <strong>{swap.incoming}</strong>
                    <small>{swap.to_bag ? text.stowBow : text.stowItem} · {swap.outgoing}</small>
                </span>
                <span><b>{text.swap} <Speed speed={1} /></b></span>
            </button>)}
        </>}
        {hero.potions.length > 0 && <>
            <span className="game-note">{text.pockets}{full && <> · {text.fullHealth}</>}</span>
            <Choices remaining={battle?.remaining} options={groupPotions(hero.potions)} action="USE" {...controls} busy={full || controls.busy} />
        </>}
        {!fighting && hero.pending.length > 0 && <div className="game-pending">
            <h3><Icon name="treasure" /> {text.pending}</h3>
            <p className="game-note">{text.pendingHint}</p>
            {hero.pending.map(item => (
                <button key={item.id} className="maze-button" type="button" disabled={controls.busy}
                    onClick={() => controls.act({ action: "CLAIM", item_id: item.id })}>
                    {text.claim} · {item.name}
                </button>
            ))}
        </div>}
        {battle?.remaining === 1 && <button className="maze-button maze-button--quiet" type="button"
            onClick={() => controls.act({ action: "END_TURN" })} disabled={controls.busy}>{text.endTurn}</button>}
        <Link to="/backpack">{battle ? text.viewGear : text.changeGear}</Link>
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
