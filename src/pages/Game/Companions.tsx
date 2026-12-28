import { useState } from "react";
import { Link } from "react-router";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import CompanionIcon from "@/components/ItemCard/CompanionIcon";
import { companionNames, summonEffects, type CompanionKind } from "@/components/ItemCard/companion";
import { magicLabel } from "@/components/ItemCard/item";
import { common, items } from "@/i18n";
import game from "@/i18n/ru/game.json";
import { companionCanAct, spellCostError, type CompanionAction, type Hero, type HeroCompanion, type Run } from "./model";
import Forge from "./Forge";
import type { Controls } from "./useRun";
import "./Companions.css";

const text = game.companion;
const kinds = Object.keys(companionNames) as CompanionKind[];

function carriesItems(kind: CompanionKind) {
    return kind === "SKELETON" || kind === "ENT";
}

function CompanionDetails({ ally }: { ally: HeroCompanion }) {
    const { kind, attack, defense, daily_cost } = ally;
    return <>
        <div className="game-forge__result">
            <CompanionIcon kind={kind} />
            <span><Icon name="sword" /> {game.forge.attack} {attack}</span>
            {defense > 0 && <span><Icon name="shield" /> {game.defense} {defense}</span>}
            {kind === "BANSHEE" && <strong>{text.cost.BANSHEE.replace("{value}", String(daily_cost))}</strong>}
        </div>
        <p>{items.magicDescriptions[summonEffects[kind]]}</p>
        <p>{text.skills[kind]}</p>
        {carriesItems(kind) && <p>{text.exchange}</p>}
        <p>{text.rules}</p>
    </>;
}

export function Summons({ run, busy, act, groupId }: Controls & { run: Run; groupId?: number }) {
    const [open, setOpen] = useState<"menu" | "forge">();
    const { hero } = run;
    if (!run.started || run.battle || run.encounter) return null;
    const close = () => setOpen(undefined);
    const menu = () => setOpen("menu");
    const ally = hero.companion;
    if (ally) {
        const { kind, daily_cost } = ally;
        return <>
            <button type="button" className="maze-button game-interact game-companion" aria-haspopup="dialog"
                disabled={busy} onClick={menu}>
                <CompanionIcon kind={kind} />{companionNames[kind]}
                <small>{text.cost[kind].replace("{value}", String(daily_cost))}</small>
                <Icon name="chevron" />
            </button>
            {open && <Dialog className="companion-dialog" title={companionNames[kind]} onClose={close} busy={busy} footer={<>
                <button type="button" className="maze-button" disabled={busy} data-action="DISMISS"
                    onClick={() => { close(); act({ action: "DISMISS" }); }}>{text.dismiss}</button>
                {carriesItems(kind) && <Link className="maze-button maze-button--accent" to="/backpack"
                    state={{ assignment: run.id, groupId }}>{game.bag}</Link>}
            </>}>
                <CompanionDetails ally={ally} />
                <p>{kind === "FORGED" ? text.dismissForged : text.dismissHint}</p>
            </Dialog>}
        </>;
    }

    // Энта можно отпустить даже без шагов, не выходя из палатки.
    if (run.camping) return null;
    const options = kinds.flatMap(kind => {
        if (kind === "SKELETON" && !run.fallen) return [];
        if (kind === "BANSHEE" && !run.after_victory) return [];
        const effect = summonEffects[kind];
        const spell = hero.spells?.find(s => s.magic_effect === effect);
        return spell ? [{ kind, effect, spell }] : [];
    });
    if (!options.length) return null;
    const forge = options.find(option => option.kind === "FORGED");
    if (open === "forge" && forge) return <Forge spellId={forge.spell.id} options={hero.forge ?? { swords: [], shields: [] }}
        busy={busy} act={act} back={menu} close={close} />;
    return <>
        <button type="button" className="maze-button game-interact game-companion" aria-haspopup="dialog"
            disabled={busy} onClick={menu}>
            <span>{options.slice(0, 3).map(({ kind }) => <CompanionIcon key={kind} kind={kind} />)}
                {options.length > 3 && <small>+{options.length - 3}</small>}
            </span>
            {options.length === 1 ? items.magicEffects[options[0].effect] : text.summon}
            <Icon name="chevron" />
        </button>
        {open && <Dialog className="companion-dialog" title={text.summon} onClose={close} busy={busy}
            footer={<button className="maze-button" type="button" onClick={close}>{common.close}</button>}>
            <p>{text.rules}</p>
            {options.map(({ kind, effect, spell }) => {
                const blocked = spellCostError(spell, hero);
                const action = effect === "FORGED" ? "FORGE" : effect === "RAISE" ? "RAISE" : "SUMMON";
                return <button key={effect} type="button" className="maze-button game-summon"
                    disabled={busy || !!blocked} data-action={action === "FORGE" ? "CHOOSE_MATERIALS" : action}
                    aria-haspopup={action === "FORGE" ? "dialog" : undefined} title={magicLabel(spell)}
                    onClick={() => {
                        if (action === "FORGE") return setOpen("forge");
                        close();
                        act({ action, item_id: spell.id });
                    }}>
                    <CompanionIcon kind={kind} />
                    <span>
                        <strong>{items.magicEffects[effect]}
                            {action === "FORGE" ? <Icon name="forward" /> :
                                <span aria-label={items.effects.mana + " " + spell.mana_cost}><Icon name="mana" /> {spell.mana_cost}</span>}
                            {kind === "SKELETON" && <span className="battle-card__blood" aria-label={items.bloodCost}>
                                <Icon name="heart" /> 1
                            </span>}
                        </strong>
                        {items.magicDescriptions[effect]}
                        {blocked && <b>{blocked}</b>}
                    </span>
                </button>;
            })}
        </Dialog>}
    </>;
}

export function BattleCompanion({ hero, busy, act }: Controls & { hero: Hero }) {
    const [open, setOpen] = useState(false);
    if (!hero.companion) return null;
    const { kind, remaining, attack, defense } = hero.companion;
    const skeleton = kind === "SKELETON";
    const missingHealth = skeleton && remaining > 0 && hero.health <= 1;
    const name = companionNames[kind];
    const status = name + " · " + text.remaining + " " + remaining + " / 2";
    const close = () => setOpen(false);
    function order(action: CompanionAction) {
        const hit = action === "COMPANION_ATTACK";
        const scream = hit && kind === "BANSHEE";
        const paid = !hit && kind === "GOLEM";
        const label = [name, scream ? text.scream : hit ? game.attack : text.guard, hit ? attack : "+" + defense,
            skeleton && text.cost.SKELETON, missingHealth && game.needBlood,
            paid && text.cost.GOLEM, paid && !hero.mana && game.needMana].filter(Boolean).join(" · ");
        return <button className="maze-button" type="button" data-action={action} disabled={busy || !companionCanAct(hero, action)}
            aria-label={label} title={label}
            onClick={event => { if (event.detail <= 1) act({ action }); }}>
            <Icon name={scream ? "wand" : hit ? "sword" : "shield"} />
            <span className="battle-companion__label">{scream ? text.scream : hit ? text.attack : game.defense}</span>
            {hit ? attack : "+" + defense}
            {skeleton && <span className="battle-card__blood">−1<Icon name="heart" /></span>}
            {paid && <span className="battle-companion__mana">−1<Icon name="mana" /></span>}
        </button>;
    }
    return <div className="battle-companion" data-kind={kind}>
        <button type="button" className="maze-button battle-companion__status" aria-haspopup="dialog"
            title={status} aria-label={status} onClick={() => setOpen(true)}>
            <CompanionIcon kind={kind} /><span>{kind === "GOLEM" ? text.golem : name}</span><b>{remaining}/2</b>
        </button>
        {order("COMPANION_ATTACK")}
        {kind !== "WOLF" && kind !== "BANSHEE" && order("COMPANION_GUARD")}
        {missingHealth && <small role="status">{game.needBlood}</small>}
        {open && <Dialog className="companion-dialog" title={name} onClose={close}
            footer={<button className="maze-button" type="button" onClick={close}>{common.close}</button>}>
            <CompanionDetails ally={hero.companion} />
        </Dialog>}
    </div>;
}
