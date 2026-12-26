import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import AdventureArt from "@/components/AdventureArt";
import Icon from "@/components/Controls/Icon";
import BattleCards, { Speed } from "./BattleCards";
import AttackArt from "./AttackArt";
import ManeuverChances from "./ManeuverChances";
import { SquadOrder } from "./SquadPanel";
import { Remains } from "./Traces";
import { BattleCompanion } from "./Companions";
import type { MagicEffect } from "@/components/ItemCard/item";
import { useItemPicture } from "@/components/ItemCard/useItemPicture";
import MonsterArt from "@/components/MonsterCard/MonsterArt";
import { items, monsters } from "@/i18n";
import text from "@/i18n/ru/game.json";
import squadText from "@/i18n/ru/squads.json";
import { gameApi } from "./api";
import { effectText, groupPotions, potionBlocked, potionEffect, type Battle, type Encounter, type Hero, type Squad } from "./model";
import type { Controls } from "./useRun";
import "./Adventure.css";

export function EnemyHearts({ count }: { count: number }) {
    return <span className="enemy-hearts" role="img" aria-label={text.enemyHearts + " " + count + " / 3"}>
        {[1, 2, 3].map(n => <span key={n} data-filled={n <= count}><Icon name="heart" /></span>)}
    </span>;
}

function Defense({ value }: { value: number }) {
    return <span title={text.defense} aria-label={text.defense + " " + (10 + value)}><Icon name="shield" /> {10 + value}</span>;
}

function StatusEffects({ effects }: { effects: MagicEffect[] }) {
    if (!effects?.length) return null;
    return <span className="game-effects">
        {effects.map(effect => <span key={effect} data-magic={effect} title={items.magicDescriptions[effect]}
            aria-label={items.magicEffects[effect] + " · " + items.magicDescriptions[effect]}>
            {items.magicEffects[effect]}
        </span>)}
    </span>;
}

function Vitals({ hero }: { hero: Hero }) {
    const { health: hp, max_health: max, defense, mana, max_mana } = hero;
    return <span className="game-vitals">
        <span title={text.health} aria-label={text.health + " " + hp + " / " + max}>
            <Icon name="heart" /> {hp} / {max}
        </span>
        {max_mana > 0 && <span className="game-mana" title={items.effects.mana}
            aria-label={items.effects.mana + " " + mana + " / " + max_mana}>
            <Icon name="mana" /> {mana} / {max_mana}
        </span>}
        <Defense value={defense} />
    </span>;
}

export function Enemy({ enemy, battle, userId, assignment, position, fallen, squad }: {
    squad?: Squad | null;
    fallen?: boolean;
    enemy: Encounter; battle: Battle; userId: number; assignment: number; position: number;
}) {
    const api = gameApi(useQueryClient(), userId);
    const image = useItemPicture(["enemy-image", userId, assignment, position, enemy.name, enemy.intelligence], enemy.has_image,
        signal => api.enemyImage(assignment, signal));
    const hearts = Math.ceil(3 * battle.health / enemy.health);
    const next = enemy.attacks[battle.attack_index];
    return <div className="game-enemy">
        {squad && <SquadOrder squad={squad} userId={userId} enemy={enemy} image={enemy.has_image ? image.url : null} />}
        <span className="battle-portrait">
            {fallen && <Remains />}
            <span className="game-enemy__art">
                <MonsterArt kind={enemy.kind} intelligence={enemy.intelligence} image={enemy.has_image ? image.url : null} />
            </span>
            <span className="battle-portrait__name">
                {enemy.intelligence === "BOSS" && <span className="battle-boss" role="img"
                    aria-label={monsters.intelligence.BOSS + " · " + monsters.bossTurn}
                    title={monsters.intelligence.BOSS + " · " + monsters.bossTurn}><Icon name="crown" /></span>}
                {enemy.name}
            </span>
            <span className="game-vitals">
                <EnemyHearts count={hearts} />
                <Defense value={battle.defense} />
            </span>
            <StatusEffects effects={battle.enemy_effects} />
        </span>
        {next && <span className="battle-intent">
            <span className="battle-intent__back" />
            <span className="battle-intent__back" />
            <span className="battle-intent__face">
                <Speed speed={next.speed} />
                <AttackArt effect={next.effect} />
                <span className="battle-card__text">
                    <strong title={monsters.effects[next.effect]}>
                        {next.effect === "COLD_DAMAGE" || next.effect === "POISON" || next.effect === "DRAIN"
                        ? text.shortEffects[next.effect] : monsters.effects[next.effect]}</strong>
                    <span>{effectText(next.value, next.effect)}</span>
                </span>
            </span>
        </span>}
    </div>;
}

export function Player({ hero, battle, userId, squad, skip, defenseResult, ...controls }: Controls & {
    hero: Hero; battle: Battle | null; userId: number; squad: Squad | null; skip: () => void;
    defenseResult?: number;
}) {
    if (!battle) {
        const tent = squad ? null : hero.tent_id;
        const potions = groupPotions(hero.potions).filter(p => !potionBlocked(hero, p));
        if (!tent && !potions.length) return null;
        return <div className="game-player game-potions">
            {tent && <button type="button" className="maze-button game-choice game-pitch"
                disabled={controls.busy} onClick={() => controls.act({ action: "PITCH", item_id: tent })}>
                <AdventureArt tile="tent" />
                <span><strong>{text.pitch}</strong><small>{text.pitchHint}</small></span>
            </button>}
            {potions.map(potion => <button key={potion.id}
                type="button" className="maze-button game-choice" data-action="USE" disabled={controls.busy} data-resource={potion.resource}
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
                    <small>{potionEffect(potion)} <Speed speed={1} /></small>
                </span>
            </button>)}
        </div>;
    }
    const waiting = !!squad && squad.turn_id !== userId;
    const actor = squad?.members.find(member => member.id === squad.turn_id);
    const activeDefense = battle.defending ? battle.defense_gain : undefined;
    return <section className="battle-player">
        <div className="battle-turn" role="status">
            <div className="battle-round">
                <span>{text.round} {battle.round} · {waiting
                    ? actor ? squadText.turn + " @" + actor.username : squadText.waiting
                    : text.you}</span>
                {!waiting && <strong aria-label={text.points + " " + battle.remaining + " / 2"}>
                    <Speed speed={battle.remaining} /> {battle.remaining} / 2
                </strong>}
            </div>
            <ManeuverChances battle={battle} />
            <div className="battle-hero">
                <Vitals hero={hero} />
                {activeDefense != null && <span className="battle-defense" data-success={activeDefense > 0}>
                    {activeDefense ? text.defendSuccess.replace("{value}", String(activeDefense)) : text.defendFailed}
                </span>}
                <StatusEffects effects={battle.hero_effects} />
            </div>
        </div>
        <BattleCompanion hero={hero} act={controls.act} busy={controls.busy || waiting} />
        <BattleCards userId={userId} hero={hero} battle={battle} act={controls.act} busy={controls.busy || waiting} />
        <div className="battle-links">
            {!waiting && battle.defend_chance == null && battle.remaining === 1 && !battle.dodging &&
                <button className="maze-button battle-dodge" type="button" disabled={controls.busy}
                    title={text.dodgeHint}
                    onClick={event => { if (event.detail <= 1) controls.act({ action: "DODGE" }); }}>
                    {text.dodgeAction} · {battle.dodge_chance}%
                </button>}
            {waiting ? squad.can_skip
                ? <button className="maze-button" type="button" disabled={controls.busy}
                    onClick={event => { if (event.detail <= 1) skip(); }}>{squadText.skip}</button>
                : <p className="squad-wait">{squadText.skipHint}</p>
                : <button className="maze-button battle-skip" type="button" data-action="END_TURN" disabled={controls.busy}
                    onClick={event => { if (event.detail <= 1) controls.act({ action: "END_TURN" }); }}>
                    {battle.remaining === 2 ? text.skipTurn : text.skipRemaining}
                </button>}
        </div>
        {defenseResult != null && !battle.defending && <p className="battle-defense" role="status" data-success={defenseResult > 0}>
            {defenseResult ? text.defendPrevious.replace("{value}", String(defenseResult)) : text.defendFailed}
        </p>}
    </section>;
}

export function Journal({ log, event }: { log: string[]; event: string | null }) {
    const panel = useRef<HTMLElement>(null);
    const victory = event === "VICTORY", camp = event === "CAMP";
    useEffect(() => {
        if (victory && panel.current && panel.current.getBoundingClientRect().top < 0) {
            panel.current.scrollIntoView({ block: "start" });
        }
    }, [victory]);
    if (!log.length && !victory && !camp) return null;
    return <section role="status" ref={panel} className="game-panel game-journal" data-event={event}>
        <h3>{victory ? <><EnemyHearts count={0} /> {text.victory}</>
            : camp ? <><Icon name="camp" /> {text.campReached}</> : text.journal}</h3>
        {log.map((entry, i) => <p key={i}>{entry}</p>)}
    </section>;
}
