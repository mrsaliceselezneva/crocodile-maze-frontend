import { magicLabel } from "@/components/ItemCard/item";
import text from "@/i18n/ru/game.json";
import items from "@/i18n/ru/items.json";
import { canPlay, spellCostError, squadSteps, type Direction, type Run } from "./model";
import type { Controls } from "./useRun";
import "./Guidance.css";

function Star() {
    return <svg className="guidance__star" width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="11" fill="none" stroke="#cb9446" />
        <path fill="#db9142" d="M5 5 16 12 27 5 20 16 27 27 16 20 5 27 12 16Z" />
        <path fill="#ffe395" d="m16 0 3.6 12.4L32 16l-12.4 3.6L16 32l-3.6-12.4L0 16l12.4-3.6Z" />
        <path fill="#fffde8" d="m16 8 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" />
    </svg>;
}

export function Guidance({ run, busy, act, seconds, direction }: Controls & {
    run: Run; seconds: number; direction?: Direction;
}) {
    if (seconds > 0) {
        const clock = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
        return <div className="guidance" title={items.magicDescriptions.GUIDANCE}>
            <Star />
            <span>{items.magicEffects.GUIDANCE}</span>
            {direction && <strong>{text.directions[direction]}</strong>}
            <span role="timer">{clock}</span>
        </div>;
    }
    const spell = run.hero.spells?.find(s => s.magic_effect === "GUIDANCE");
    if (!spell || run.camping || run.encounter || run.movement_locked_until || run.camp_pending || run.hero.loot) return null;
    const command = { action: "GUIDANCE", item_id: spell.id } as const;
    const blocked = !run.steps || squadSteps(run.squad) === 0 ? text.starNoSteps : spellCostError(spell, run.hero);
    return <button className="maze-button guidance" type="button" data-action="GUIDANCE"
        disabled={busy || !canPlay(run, command)} title={items.magicDescriptions.GUIDANCE}
        onClick={() => act(command)}>
        <Star />
        <strong>{text.lightStar}</strong>
        <span>{blocked || items.guidanceTime + " · " + magicLabel(spell)}</span>
    </button>;
}
