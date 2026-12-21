import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { statKeys } from "@/components/combatStats";
import { common, items } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { gameApi } from "./api";
import type { StudentStats, Upgrade } from "./model";

const labels = { ...items.stats, max_health: text.health };
const parameters: Upgrade[] = [...statKeys, "max_health"];

export function GrowthChoices({ stats, busy, onUpgrade }: {
    stats: StudentStats; busy: boolean; onUpgrade: (stat: Upgrade) => void;
}) {
    return <section className="student-growth" aria-busy={busy}>
        <h3>{text.growth}</h3>
        <div className="growth-points" role="status">{text.unspent} <strong>{stats.points}</strong></div>
        <p>{stats.in_battle ? text.upgradeLock : text.upgradeCost}</p>
        {parameters.map(stat => {
            const value = stats[stat];
            const maximum = value >= (stat === "max_health" ? 20 : 6);
            const step = stat === "max_health" ? 2 : 1;
            return <div key={stat} className="growth-choice">
                <div>
                    <strong>{labels[stat]} · {value}</strong>
                    <small>{text.upgradeHints[stat]}</small>
                </div>
                <button className="maze-button" type="button" disabled={busy || stats.in_battle || maximum || stats.points < 10}
                    aria-label={labels[stat] + " · " + (maximum ? text.upgradeMax : text.upgrade + " " + value + " → " + (value + step))}
                    onClick={event => { if (event.detail <= 1) onUpgrade(stat); }}>
                    {maximum ? text.upgradeMax : "+" + step}
                </button>
            </div>;
        })}
    </section>;
}

export default function StudentGrowth({ userId }: { userId: number }) {
    const client = useQueryClient();
    const api = gameApi(client, userId);
    const queryKey = ["student-stats", userId];
    const sending = useRef(false);
    const query = useQuery({
        queryKey, retry: false, gcTime: 0, queryFn: ({ signal }) => api.stats(signal),
        refetchInterval: 30000,
    });
    const mutation = useMutation({
        mutationFn: ({ stat, revision }: { stat: Upgrade; revision: number }) => api.upgrade(stat, revision),
        retry: false, networkMode: "always",
        onMutate: () => client.cancelQueries({ queryKey }),
        onSuccess: async stats => {
            await client.cancelQueries({ queryKey });
            client.setQueryData(queryKey, stats);
            await client.invalidateQueries({ queryKey: ["game", userId] });
        },
        onError: () => client.invalidateQueries({ queryKey }),
        onSettled: () => { sending.current = false; },
    });
    function upgrade(stat: Upgrade) {
        if (sending.current || !query.data) return;
        sending.current = true;
        mutation.mutate({ stat, revision: query.data.revision });
    }
    if (query.error) return <p role="alert">{query.error.message}
        <button type="button" className="maze-button" onClick={() => void query.refetch()}>{common.retry}</button>
    </p>;
    if (!query.data) return <p role="status">{common.loading}</p>;
    return <>
        <GrowthChoices stats={query.data} busy={mutation.isPending} onUpgrade={upgrade} />
        {mutation.error && <p role="alert" className="maze-error">{mutation.error.message}</p>}
    </>;
}
