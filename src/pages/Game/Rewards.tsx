import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Icon from "@/components/Controls/Icon";
import Steps from "@/components/Controls/Steps";
import text from "@/i18n/ru/game.json";
import { gameApi } from "./api";

function decimal(value: number) {
    return (value / 10).toLocaleString("ru-RU", { minimumFractionDigits: 1 });
}

export default function Rewards({ userId, steps }: { userId: number; steps: number }) {
    const client = useQueryClient();
    const api = gameApi(client, userId);
    const key = ["solutions", userId];
    const query = useQuery({ queryKey: key, queryFn: ({ signal }) => api.rewards(signal), retry: false });
    const { mutate, isPending, error, submittedAt } = useMutation({
        mutationFn: api.sync, retry: false, networkMode: "always",
        onSuccess: data => {
            client.setQueryData(key, data);
            void client.invalidateQueries({ queryKey: ["game", userId] });
        },
    });
    const info = query.data;
    const message = error?.message || query.error?.message || info?.error;
    useEffect(() => {
        if (!info?.active || isPending || query.isFetching) return;
        // Незавершённая страница продолжится после ограничения API. Сбой сети
        // оставляет игровой баланс доступным и не порождает частых повторов.
        const last = Math.max(submittedAt, Date.parse(info.last_sync ?? "") || 0);
        const wait = info.pending && !error ? Math.max(info.retry_after, 2) * 1000
            : message ? 300000 : Math.max(1000, last + 300000 - Date.now());
        const check = () => {
            if (document.hidden) document.addEventListener("visibilitychange", check, { once: true });
            else mutate();
        };
        const timer = window.setTimeout(check, wait);
        return () => {
            window.clearTimeout(timer);
            document.removeEventListener("visibilitychange", check);
        };
    }, [info, submittedAt, isPending, error, query.isFetching, message, mutate]);
    return <div className="game-wallet">
        <span className="game-balance" title={text.steps}><Steps /> {steps}</span>
        {info?.active && <details>
            <summary aria-label={text.bonus + " ×" + decimal(info.multiplier_tenths)}><span>Codeforces · {info.handle}</span><strong>×{decimal(info.multiplier_tenths)}</strong>
                <Icon name="chevron" /></summary>
            <div className="game-panel game-rewards">
                <h3>Codeforces · {info.handle}</h3>
                <p>{text.reward}</p>
                <dl>
                    <dt>{text.solved}</dt><dd>{info.solved}</dd>
                    <dt>{text.today}</dt><dd>{info.today}</dd>
                    <dt>{text.streak}</dt><dd>{info.streak}</dd>
                    <dt>{text.bonus}</dt><dd>×{decimal(info.multiplier_tenths)}</dd>
                    <dt>{text.carry}</dt><dd>{decimal(info.remainder_tenths)}</dd>
                </dl>
                <p className="game-note">{text.repeat}</p>
                <p className="game-note">{text.bonusHint}</p>
                {info.last_sync && <p>{text.updated} · {new Date(info.last_sync).toLocaleString("ru-RU")}</p>}
            </div>
        </details>}
        {info?.active && <button className="maze-button" type="button" disabled={isPending}
            title={text.sync} aria-label={text.sync} onClick={() => mutate()}>
            <Icon name="refresh" /><span>{isPending || info.pending ? text.syncing : text.sync}</span>
        </button>}
        {message && <small role="status">{message}</small>}
    </div>;
}
