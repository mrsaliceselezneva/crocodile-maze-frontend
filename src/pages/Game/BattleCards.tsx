import { useState, useSyncExternalStore, type CSSProperties } from "react";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import ItemArtwork from "@/components/ItemCard/ItemArtwork";
import { Symbols } from "@/components/ItemCard/ItemMarks";
import { automaticSpell, magicHint, magicLabel, usesBlood } from "@/components/ItemCard/item";
import { isSummon } from "@/components/ItemCard/companion";
import { inventory, items } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { hands, slotLabel, type Entry } from "../Inventory/slots";
import { useInventory, useInventoryPicture } from "../Inventory/useInventory";
import {
    effectText, groupPotions, potionBlocked, potionEffect, spellBlocked,
    type CardAction, type Battle, type Hero, type Option, type Spell,
} from "./model";
import ManeuverArt from "./ManeuverArt";
import MobileFan from "./MobileFan";
import { cardKey, type Card } from "./MobileFanModel";
import type { Controls } from "./useRun";
import "./BattleCards.css";

const compact = typeof window !== "undefined" ? window.matchMedia?.("(max-width: 760px)") : undefined;

function onResize(notify: () => void) {
    compact?.addEventListener("change", notify);
    return () => compact?.removeEventListener("change", notify);
}

export function Speed({ speed }: { speed: number }) {
    const label = speed === 2 ? items.actionHints.FULL : items.actionHints.QUICK;
    return <span className="game-speed" role="img" aria-label={label} title={label}>
        <Symbols kind="action" double={speed === 2} />
    </span>;
}

function Illustration({ entry, userId }: { entry: Entry; userId: number }) {
    const item = useInventoryPicture(userId, entry);
    return <ItemArtwork item={item} />;
}

function CardFace({ card, userId }: { card: Card; userId: number }) {
    const { command, speed, entry, source, title, effect, manaCost, magic, inactive } = card;
    const cast = command.action === "CAST";
    return <>
        <span className="battle-card__top">
            {!cast && <Speed speed={speed} />}
            {!!manaCost && <span className="battle-card__mana" data-inactive={inactive}>
                <Icon name="mana" />{manaCost}
            </span>}
            {cast && usesBlood(magic)
                ? <span className="battle-card__blood" title={items.bloodCost}><Icon name="heart" />1</span>
                : (cast || !manaCost) && <span>{source}</span>}
        </span>
        <span className="battle-card__art">
            {command.action === "DODGE" || command.action === "DEFEND" || command.action === "FLEE" ? <ManeuverArt action={command.action} />
                : entry ? <Illustration userId={userId} entry={entry} /> :
                <ItemArtwork item={{ category: cast ? "SPELL" : command.action === "USE" ? "CONSUMABLE" :
                    command.action === "GUARD" ? "SHIELD" : "WEAPON", image: null, size: "SMALL",
                    illustration: card.potionResource === "mana" ? "mana_potion" : undefined, magic_effect: magic }} />}
            {magic && <span className="battle-card__magic" data-magic={magic}>
                {inactive && !cast ? text.noEnchant : magic === "CRIT" ? text.criticalLuck :
                    magic === "FUMBLE" ? text.criticalJinx : magic === "DRAIN" ? text.drainHealing :
                    magic === "BONE" ? text.boneBlock : items.magicEffects[magic]}
            </span>}
        </span>
        <span className="battle-card__text">
            <strong>{title}</strong>
            <span>{effect}</span>
        </span>
    </>;
}

function enchantment(option: Option | Spell, mana: number) {
    const { mana_cost: manaCost, magic_effect: magic } = option;
    const inactive = !!manaCost && manaCost > mana;
    return {
        manaCost, magic, inactive,
        hint: [magicLabel(option), magic && magicHint(magic),
            inactive && option.speed !== 0 && items.enchantHint].filter(Boolean).join(" · "),
    };
}

type Props = Controls & { userId: number };

function Fan({ userId, label, name, cards, busy, act }: {
    userId: number; label: string; name: string; cards: Card[]; busy: boolean; act: (action: CardAction) => void;
}) {
    return <section className="battle-fan" data-fan={name} data-count={cards.length} aria-label={label}>
        <div className="battle-fan__cards">
            {!cards.length && <span className="battle-empty">{inventory.empty}</span>}
            {cards.map((card, i) => {
                const { command, source, title, effect, speed, hint, reason } = card;
                const offset = i - (cards.length - 1) / 2;
                const angle = offset * (cards.length <= 2 ? 16 : cards.length === 3 ? 9 : 5);
                const style = { "--tilt": `${angle}deg`, "--rise": `${Math.abs(offset) * (cards.length > 3 ? 3 : 5)}%` } as CSSProperties;
                const description = [source, hint, reason].filter(Boolean).join(" · ");
                return <button key={cardKey(card)} type="button" className="battle-card" style={style}
                    data-action={command.action} disabled={busy || !!reason} title={description}
                    aria-label={[title, effect, description, speed === 0 ? items.spellAction :
                        speed === 1 ? items.actionHints.QUICK : items.actionHints.FULL].join(" · ")}
                    onClick={event => { if (event.detail <= 1) act(command); }}>
                    <CardFace card={card} userId={userId} />
                </button>;
            })}
        </div>
        <h3>{label}</h3>
    </section>;
}

export default function BattleCards({ hero, battle, ...controls }: Props & { hero: Hero; battle: Battle }) {
    // Только сервер решает, что можно сыграть. Из рюкзака берём изображение и подпись ячейки.
    const { entries } = useInventory(controls.userId);
    const mobile = useSyncExternalStore(onResize, () => !!compact?.matches, () => false);
    const [choosing, choose] = useState<number>();
    const find = (id: number) => entries.find(entry => entry.id === id);
    const handLabel = (entry?: Entry) => entry && hands.some(slot => slot === entry.slot)
        ? slotLabel(entry.slot, entry.item.size === "LARGE") : inventory.hands;

    const held: Card[] = hero.weapons.concat(hero.shields).map(option => {
        const entry = find(option.id);
        const guard = hero.shields.includes(option);
        const enchant = enchantment(option, hero.mana);
        return {
            ...enchant,
            command: { action: guard ? "GUARD" : "ATTACK", item_id: option.id },
            entry, source: handLabel(entry), title: option.name, speed: option.speed,
            effect: effectText(option.value, guard ? "DEFENSE" : "DAMAGE"),
            hint: [guard ? text.guard : text.attack, option.stat && items.stats[option.stat] + " +" + option.bonus,
                enchant.hint, option.description].filter(Boolean).join(" · "),
            reason: option.speed > battle.remaining ? text.quickOnly : undefined,
        };
    });
    held.sort((a, b) => Number(a.entry?.slot === "left_hand") - Number(b.entry?.slot === "left_hand"));

    const spells: Card[] = (hero.spells ?? []).filter(spell =>
        spell.magic_effect !== "GUIDANCE" && !isSummon(spell.magic_effect)).map(spell => {
        const entry = find(spell.id);
        const enchant = enchantment(spell, hero.mana);
        const automatic = automaticSpell(spell.magic_effect);
        const code = spell.magic_effect;
        const title = !mobile && (code === "CRIT" || code === "FUMBLE") && spell.name === items.magicEffects[code]
            ? text.criticalTitles[code] : spell.name;
        return {
            ...enchant,
            command: { action: "CAST", item_id: spell.id }, speed: 0, entry,
            title, effect: automatic ? items.noRoll : effectText(spell.value, "DAMAGE"),
            source: spell.slot ? slotLabel(spell.slot, entry?.item.size === "LARGE") : text.spells,
            hint: [text.cast, title !== spell.name && spell.name,
                !automatic && spell.bonus != null && items.stats.intellect + " +" + spell.bonus,
                enchant.hint, automatic ? items.spellRules : text.castHint, spell.description].filter(Boolean).join(" · "),
            reason: spellBlocked(spell, hero, battle),
        };
    });

    const groups = groupPotions(hero.potions);
    const potions: Card[] = groups.map(potion => {
        const entry = find(potion.id);
        const count = potion.count > 1 ? " ×" + potion.count : "";
        const title = entry && ["potion", "mana_potion"].includes(entry.item.illustration?.toLowerCase() ?? "")
            ? text.potionCard[entry.item.size] : mobile ? potion.name : text.use;
        return {
            command: { action: "USE", item_id: potion.id }, speed: 1, entry,
            source: potion.source === "bag" ? text.bag : potion.slot && potion.count === 1
                ? slotLabel(potion.slot) : inventory.pockets,
            title: title + count, effect: potionEffect(potion), potionResource: potion.resource,
            hint: [title !== potion.name && potion.name + count, text.potionSource[potion.source],
                potion.description].filter(Boolean).join(" · "),
            reason: potionBlocked(hero, potion),
        };
    });

    const exchanges: Card[] = [];
    // У одного предмета может быть две допустимые замены. До выбора руки ход не тратится.
    for (const id of new Set(hero.swaps.map(swap => swap.item_id))) {
        const options = hero.swaps.filter(swap => swap.item_id === id);
        const swap = options[0];
        const entry = find(id);
        exchanges.push({
            command: { action: "SWAP", item_id: id, hand_id: swap.hand_id }, speed: 1, entry,
            source: entry?.slot.startsWith("pocket_") ? slotLabel(entry.slot) : inventory.pockets,
            title: mobile ? swap.incoming : text.swap, effect: mobile ? text.exchange : swap.incoming,
            hint: options.length > 1 ? text.chooseHand : [
                text.swapFor.replace("{name}", () => swap.outgoing), swap.to_bag ? text.stowBow : text.stowItem,
            ].join(" · "),
        });
    }
    const targets: Card[] = hero.swaps.filter(swap => swap.item_id === choosing).map(swap => {
        const entry = find(swap.hand_id);
        return {
            command: { action: "SWAP", item_id: swap.item_id, hand_id: swap.hand_id }, speed: 1, entry,
            source: handLabel(entry), title: swap.outgoing, effect: text.stowItem, hint: swap.incoming,
        };
    });

    function playPocket(command: CardAction) {
        if (command.action === "SWAP" && hero.swaps.some(s => s.item_id === command.item_id && s.hand_id !== command.hand_id)) {
            choose(command.item_id);
        } else {
            controls.act(command);
        }
    }
    const hasPocket = exchanges.length > 0 || groups.some(potion => potion.source === "pocket");
    const pocketLabel = groups.some(potion => potion.source === "bag")
        ? hasPocket ? text.pocketBag : text.bag : inventory.pockets;
    const updated = battle.defend_chance != null;
    const actions: Card[] = [{
        command: { action: "DODGE" }, title: text.dodge, source: updated ? items.stats.dexterity : text.maneuver, speed: 1,
        effect: battle.dodging ? updated ? text.prepared : text.dodging : battle.dodge_reduction != null
            ? battle.dodge_chance + "% · −" + battle.dodge_reduction : text.chance.replace("{value}", String(battle.dodge_chance)),
        hint: updated ? text.reduceHint.replace("{value}", String(battle.dodge_reduction)) : text.dodgeHint,
        reason: battle.dodging ? text.dodging : undefined,
    }];
    if (updated) actions.push({
        command: { action: "DEFEND" }, title: text.defense, source: items.stats.strength, speed: 1,
        effect: battle.defending ? battle.defense_gain ? "+" + battle.defense_gain : text.defendMiss
            : battle.defend_chance + "% · +" + battle.defense_bonus,
        hint: text.defendHint.replace("{value}", String(battle.defense_bonus)),
        reason: battle.defending ? text.defendSpent : undefined,
    });
    actions.push({
        command: { action: "FLEE" }, title: text.flee, source: updated ? items.stats.intellect : text.maneuver, speed: 2,
        effect: text.chance.replace("{value}", String(battle.flee_chance)),
        hint: text.fleeHint, reason: battle.remaining < 2 ? text.quickOnly : undefined,
    });
    const maneuverCards = <Fan name="actions" label={text.points} cards={actions} {...controls} />;
    return <div className="battle-decks" data-spells={spells.length > 0 || undefined}>
        {mobile ? <>
            <MobileFan cards={[...held, ...spells, ...potions, ...exchanges, ...(updated ? [] : actions)]} busy={controls.busy}
                act={playPocket} renderCard={card => <CardFace card={card} userId={controls.userId} />} />
            {updated && maneuverCards}
        </>
            : <>
                <Fan name="pockets" label={pocketLabel} cards={[...potions, ...exchanges]} {...controls} act={playPocket} />
                <Fan name="hands" label={text.hands} cards={held} {...controls} />
                {spells.length > 0 && <Fan name="spells" label={text.spells} cards={spells} {...controls} />}
                {maneuverCards}
            </>}
        {targets.length > 0 && <Dialog className="battle-swap" title={text.chooseHand}
            footer={null} onClose={() => choose(undefined)}>
            <Fan name="swap" label={targets[0].hint} cards={targets} {...controls} act={command => {
                choose(undefined);
                controls.act(command);
            }} />
        </Dialog>}
    </div>;
}
