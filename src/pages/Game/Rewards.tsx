import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import Steps from "@/components/Controls/Steps";
import { common } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { gameApi, rewardsKey, type Rewards as Balance } from "./api";
import StudentGrowth from "./StudentGrowth";
import "./Rewards.css";

function decimal(value: number) {
    return (value / 10).toLocaleString("ru-RU", { minimumFractionDigits: 1 });
}

function settledLabel(day: string) {
    const yesterday = new Date(Date.now() - 86400000).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" });
    const date = day.split("-").reverse().join(".");
    return date === yesterday ? text.yesterday : text.settled.replace("{date}", date);
}

export function RewardSummary({ info }: { info: Balance }) {
    return <>
        <dl>
            <dt>{text.steps}</dt><dd>{info.steps}</dd>
            <dt>{text.bonus}</dt><dd>×{decimal(info.multiplier_tenths)}</dd>
            <dt>{text.gold}</dt><dd>{info.coins}</dd>
        </dl>
        {info.handle && <h3>Codeforces · {info.handle}</h3>}
        <p>{text.schedule}</p>
        <dl>
            {info.settled_day && <>
                <dt>{settledLabel(info.settled_day)}</dt><dd>{info.yesterday}</dd>
            </>}
            <dt>{text.solved}</dt><dd>{info.solved}</dd>
            <dt>{text.streak}</dt><dd>{info.streak}</dd>
            <dt>{text.record}</dt><dd>{info.record_days}</dd>
            <dt>{text.carry}</dt><dd>{decimal(info.remainder_tenths)}</dd>
        </dl>
        <p>{text.reward}</p>
        <p>{text.bonusHint}</p>
        {info.pending && <p role="status">{text.settling}</p>}
        {info.last_sync && <small>{text.updated} · {new Date(info.last_sync).toLocaleString("ru-RU")}</small>}
    </>;
}

export default function Rewards({ userId, covered }: { userId: number; covered: boolean }) {
    const [open, setOpen] = useState(false);
    const client = useQueryClient();
    const { data: info, error, refetch } = useQuery({
        queryKey: rewardsKey(userId), queryFn: ({ signal }) => gameApi(client, userId).rewards(signal),
        refetchInterval: 30000, refetchOnWindowFocus: "always", retry: false,
    });
    useEffect(() => {
        // React Query отслеживает видимость вкладки. Окно может оставаться видимым и без фокуса.
        const focus = () => { void refetch({ cancelRefetch: false }); };
        window.addEventListener("focus", focus);
        return () => window.removeEventListener("focus", focus);
    }, [refetch]);
    const message = error?.message || info?.error;
    const steps = info?.steps ?? "—";
    const multiplier = info ? "×" + decimal(info.multiplier_tenths) : "—";
    const coins = info?.coins ?? "—";
    const label = [text.balance, text.steps + " " + steps, text.bonus + " " + multiplier, text.gold + " " + coins].join(" · ");

    return <>
        <button type="button" className="student-wallet" disabled={covered} title={text.balance}
            aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <span title={text.steps}><Steps />{steps}</span>
            <span title={text.bonus}>{multiplier}</span>
            <span title={text.gold}><Icon name="coin" />{coins}</span>
        </button>
        {open && <Dialog title={text.balance} className="student-rewards" onClose={() => setOpen(false)}
            footer={<button className="maze-button" type="button" onClick={() => setOpen(false)}>{common.close}</button>}>
            <StudentGrowth userId={userId} />
            {info ? <RewardSummary info={info} /> : !message && <p role="status">{common.loading}</p>}
            {message && <p role="alert" className="maze-error">{message}</p>}
        </Dialog>}
    </>;
}
