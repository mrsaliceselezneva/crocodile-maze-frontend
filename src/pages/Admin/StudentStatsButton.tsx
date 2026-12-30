import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RegistrationRequest } from "@/api/auth";
import { statIcons, statKeys } from "@/components/combatStats";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { common, items } from "@/i18n";
import game from "@/i18n/ru/game.json";
import text from "@/i18n/ru/groups.json";
import { fullName, signedAmount } from "./groups/model";
import { creatorHandle } from "./person";
import { fetchStudentStats, type StatsSnapshot } from "./studentStats";
import "./StudentStatsButton.css";

type Props = {
    userId: number;
    student: RegistrationRequest;
    groupId?: number;
    assignmentId?: number;
};

export default function StudentStatsButton({ compact, ...props }: Props & { compact?: boolean }) {
    const [open, setOpen] = useState(false);
    return <>
        <button type="button" className={compact ? "maze-button maze-button--icon maze-button--quiet" : "student-stats-link"}
            title={text.stats} aria-label={text.stats + " · " + props.student.username} aria-haspopup="dialog"
            onClick={() => setOpen(true)}>
            <Icon name="stats" />{!compact && text.stats}
        </button>
        {open && <StudentStatsDialog {...props} onClose={() => setOpen(false)} />}
    </>;
}

function Resource({ stats, kind }: { stats: StatsSnapshot; kind: "health" | "mana" }) {
    const health = kind === "health";
    const current = stats[kind];
    const limit = stats[`${kind}_limit`];
    const base = stats[`max_${kind}`];
    const label = health ? game.health : items.effects.mana;
    return <div className="student-stats__resource" data-kind={kind}>
        <span><Icon name={health ? "heart" : "mana"} />
            {current !== null ? label : health ? game.healthMax : game.manaMax}
        </span>
        <strong>{current === null ? limit : `${current}/${limit}`}</strong>
        {current !== null && <span className="student-stats__bar" aria-hidden="true">
            <span style={{ width: `${100 * current / limit}%` }} />
        </span>}
        {base !== limit && <small>
            <span>{text.baseValue} {base}</span>
            <span>{text.equipment} {signedAmount(limit - base)}</span>
        </small>}
    </div>;
}

export function StudentStatsDialog({ userId, student, groupId, assignmentId, onClose }: Props & { onClose: () => void }) {
    const client = useQueryClient();
    const query = useQuery({
        queryKey: ["admin-student-stats", userId, student.id, groupId, assignmentId],
        queryFn: ({ signal }) => fetchStudentStats(client, userId, student.id, signal, groupId, assignmentId),
        retry: false, gcTime: 0, networkMode: "always",
    });
    const stats = query.error ? undefined : query.data;
    return <Dialog className="student-stats" title={text.stats} onClose={onClose} footer={
        <button type="button" className="maze-button" disabled={query.isFetching} onClick={() => void query.refetch()}>
            <Icon name="refresh" />{query.error ? common.retry : text.refreshStats}
        </button>
    }>
        <div className="student-stats__identity">
            <DiceAvatar avatar={student.avatar} />
            <div><strong>{fullName(student)}</strong><small>{creatorHandle(student)}</small></div>
            {stats?.in_battle && <span>{stats.health === 0 ? text.defeated : text.inBattle}</span>}
        </div>
        {query.isPending && <p role="status">{common.loading}</p>}
        {query.error && <p role="alert" className="maze-error">{query.error.message}</p>}
        {stats && <>
            <div className="student-stats__resources">
                <Resource stats={stats} kind="health" />
                <Resource stats={stats} kind="mana" />
            </div>
            <dl className="student-stats__values">
                {statKeys.map(key => <div key={key} data-kind={key}>
                    <dt><Icon name={statIcons[key]} />{items.stats[key]}</dt>
                    <dd><strong>{stats[key]}</strong>
                        <small>{game.perks[key]} <b>+{Math.floor(stats[key] / 10)}</b></small>
                    </dd>
                </div>)}
                <div data-kind="points">
                    <dt><Icon name="student" />{text.points}</dt>
                    <dd><strong>{stats.points}</strong></dd>
                </div>
            </dl>
        </>}
    </Dialog>;
}
