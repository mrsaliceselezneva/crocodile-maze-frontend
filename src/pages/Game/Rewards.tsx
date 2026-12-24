import Icon from "@/components/Controls/Icon";
import Steps from "@/components/Controls/Steps";
import text from "@/i18n/ru/game.json";
import type { Rewards as Balance } from "./api";
import "./Rewards.css";

type Props = { info?: Balance; trigger?: { expanded: boolean; disabled: boolean; toggle: () => void } };

export default function Rewards({ info, trigger }: Props) {
    const steps = info?.steps ?? "—";
    const multiplier = info ? "×" + (info.multiplier_tenths / 10).toLocaleString("ru-RU", { minimumFractionDigits: 1 }) : "—";
    const coins = info?.coins ?? "—";
    const points = info?.points ?? "—";
    const label = [text.balance, text.steps + " " + steps, text.bonus + " " + multiplier,
        text.gold + " " + coins, text.unspent + " " + points].join(" · ");
    const values = <>
        <span className="wallet-pair">
            <span className="wallet-steps" title={text.steps}><Steps />{steps}</span>
            <span className="wallet-bonus" title={text.bonus}>{multiplier}</span>
        </span>
        <span className="wallet-pair">
            <span className="wallet-coins" title={text.gold}><Icon name="coin" />{coins}</span>
            <span className="wallet-points" title={text.unspent}><Icon name="student" />{points}</span>
        </span>
    </>;
    if (!trigger) return <div className="student-wallet reward-summary" role="group" aria-label={label}
        aria-live="polite" aria-atomic="true">{values}</div>;
    return <button type="button" className="student-wallet" disabled={trigger.disabled}
        aria-label={label} aria-haspopup="dialog" aria-controls="account-menu"
        aria-expanded={trigger.expanded} onClick={trigger.toggle}>{values}</button>;
}
