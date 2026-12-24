import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { statKeys } from "@/components/combatStats";
import Icon from "@/components/Controls/Icon";
import { account, common, items } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { gameApi, rewardsKey, studentStatsKey, updateRewardPoints } from "./api";
import { queueInterval, type StudentStats, type Upgrade } from "./model";

const labels = { ...items.stats, max_health: text.health, max_mana: items.effects.mana };
const parameters: Upgrade[] = ["max_health", "max_mana", ...statKeys];
const icons = { max_health: "heart", max_mana: "mana", strength: "sword", dexterity: "bolt", intellect: "brain" } as const;
const plural = new Intl.PluralRules("ru");

function price(points: number) {
    const form = plural.select(points);
    return points + " " + account.profile.solutions.points[form === "one" || form === "few" ? form : "many"];
}

export function GrowthChoices({ stats, busy, onUpgrade }: {
    stats: StudentStats; busy: boolean; onUpgrade: (stat: Upgrade) => void;
}) {
    const limit = stats.health_limit ?? stats.max_health;
    const health = stats.health == null ? limit : `${stats.health}/${limit}`;
    const manaLimit = stats.mana_limit ?? stats.max_mana;
    const mana = stats.mana == null ? manaLimit : `${stats.mana}/${manaLimit}`;
    return <section className="student-growth" aria-label={text.growth} aria-busy={busy}>
        {parameters.map(stat => {
            const value = stats[stat];
            const hp = stat === "max_health";
            const mp = stat === "max_mana";
            const cost = stats.costs[stat];
            if (mp && value == null) return null;
            const label = hp && stats.health == null ? text.healthMax : mp && stats.mana == null ? text.manaMax : labels[stat];
            const action = `${labels[stat]} · ${text.upgrade} ${value} → ${value + 1} · ${price(cost)}`;
            return <div key={stat} className={`growth-choice growth-choice--${stat}`}>
                <span className="growth-choice__label">{label}</span>
                <strong><Icon name={icons[stat]} />{hp ? health : mp ? mana : value}</strong>
                <button className="maze-button" type="button" disabled={busy || stats.in_battle || stats.points < cost}
                    aria-label={action} title={stats.in_battle ? text.upgradeLock : action}
                    aria-description={stats.in_battle ? text.upgradeLock : undefined}
                    onClick={event => { if (event.detail <= 1) onUpgrade(stat); }}>
                    +1<span>{hp || mp ? price(cost) : cost + " " + text.pointShort}</span>
                </button>
                {!hp && !mp && <span className="growth-choice__perk">
                    {text.perks[stat]} <b>+{Math.floor(value / 10)}</b>
                </span>}
            </div>;
        })}
        <p className="growth-hint">{text.perks.everyTen}</p>
    </section>;
}

export default function StudentGrowth({ userId, assignmentId }: { userId: number; assignmentId?: number }) {
    const client = useQueryClient();
    const api = gameApi(client, userId);
    const queryKey = [...studentStatsKey(userId), assignmentId];
    const sending = useRef(false);
    const query = useQuery({
        queryKey, retry: false, gcTime: 0,
        queryFn: async ({ signal }) => {
            const stats = await api.stats(signal, assignmentId);
            signal.throwIfAborted();
            updateRewardPoints(client, userId, stats.points);
            return stats;
        },
        refetchInterval: () => queueInterval(),
    });
    const mutation = useMutation({
        mutationFn: ({ stat, revision }: { stat: Upgrade; revision: number }) => api.upgrade(stat, revision, assignmentId),
        retry: false, networkMode: "always",
        onMutate: () => client.cancelQueries({ queryKey }),
        onSuccess: async (stats, { stat }) => {
            await Promise.all([
                client.cancelQueries({ queryKey }),
                client.cancelQueries({ queryKey: rewardsKey(userId) }),
            ]);
            client.setQueryData(queryKey, stats);
            updateRewardPoints(client, userId, stats.points);
            const keys = [["game", userId]];
            if (stat === "strength" && stats.strength % 10 === 0) keys.push(["inventory", userId]);
            if (!client.getQueryData(rewardsKey(userId)) || (stat === "dexterity" && stats.dexterity % 10 === 0)) {
                keys.push(rewardsKey(userId));
            }
            await Promise.all(keys.map(queryKey => client.invalidateQueries({ queryKey })));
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
