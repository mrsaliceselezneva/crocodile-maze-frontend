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

export function RewardSummary({ info }: { info: Balance }) {
    return <>
        <dl className="reward-summary">
            <div><dt>{text.steps}</dt><dd>{info.steps}</dd></div>
            <div><dt>{text.bonus}</dt><dd>×{decimal(info.multiplier_tenths)}</dd></div>
            <div><dt>{text.gold}</dt><dd>{info.coins}</dd></div>
        </dl>
        {info.pending && <p role="status">{text.settling}</p>}
    </>;
}

export function RewardsDialog({ userId, assignmentId, info, message, onClose }: {
    userId: number; assignmentId?: number; info?: Balance; message?: string; onClose: () => void;
}) {
    return <Dialog title={text.balance} className="student-rewards" onClose={onClose} footer={null}>
        {info ? <RewardSummary info={info} /> : !message && <p role="status">{common.loading}</p>}
        {message && <p role="alert" className="maze-error">{message}</p>}
        <StudentGrowth key={assignmentId} userId={userId} assignmentId={assignmentId} />
    </Dialog>;
}

export default function Rewards({ userId, covered, assignmentId }: { userId: number; covered: boolean; assignmentId?: number }) {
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
        {open && <RewardsDialog userId={userId} assignmentId={assignmentId} info={info} message={message} onClose={() => setOpen(false)} />}
    </>;
}
