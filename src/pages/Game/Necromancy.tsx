import Icon from "@/components/Controls/Icon";
import { items } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { spellCostError, type Run } from "./model";
import type { Controls } from "./useRun";
import "./Necromancy.css";

function Skull() {
    return <svg viewBox="0 0 28 28" width="22" height="22" aria-hidden="true">
        <path fill="#efd6a4" stroke="#5d4739" strokeWidth="1.5" strokeLinejoin="round"
            d="M3 13Q3 3 14 3T25 13L23 19L20 20L19 25H9L8 20L5 19Z" />
        <g fill="#223635">
            <path d="M6 11L13 13Q12 18 8 17Q5 16 6 11ZM22 11L15 13Q16 18 20 17Q23 16 22 11ZM14 16L12 20H16Z" />
            <path d="M11 22H12V25H11ZM16 22H17V25H16Z" />
        </g>
        <path stroke="#88ffb6" strokeWidth="2" d="M8 14H11M17 14H20" />
    </svg>;
}

export function SkeletonStatus({ remaining }: { remaining?: number }) {
    if (!remaining) return null;
    const label = [text.skeleton, text.skeletonHits + " " + remaining, text.skeletonPrice].join(" · ");
    return <span className="game-skeleton" title={label} aria-label={label} role="status">
        <Skull /> {remaining} <span>−1 <Icon name="heart" /></span>
    </span>;
}

export function RaiseSkeleton({ run, busy, act }: Controls & { run: Run }) {
    const { hero } = run;
    if (hero.skeleton_turns) return <div className="skeleton-companion">
        <SkeletonStatus remaining={hero.skeleton_turns} /> {text.skeletonPrice}
    </div>;
    if (!run.fallen || !run.started || run.camping) return null;
    const scroll = hero.spells?.filter(spell => spell.magic_effect === "RAISE")
        .sort((a, b) => a.mana_cost - b.mana_cost)[0];
    if (!scroll) return null;
    const blocked = spellCostError(scroll, hero);
    return <button type="button" className="maze-button game-interact skeleton-raise"
        disabled={busy || !!blocked} title={items.magicDescriptions.RAISE} data-action="RAISE"
        onClick={() => act({ action: "RAISE", item_id: scroll.id })}>
        <Skull />
        <span>
            <strong>{items.magicEffects.RAISE}
                <span className="game-mana"><Icon name="mana" /> {scroll.mana_cost}</span>
                <span className="battle-card__blood"><Icon name="heart" /> 1</span>
            </strong>
            <small>{blocked ?? text.skeletonSummon}</small>
        </span>
    </button>;
}
