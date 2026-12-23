import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Dialog from "@/components/Controls/Dialog";
import GameTime from "@/components/Controls/GameTime";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import Select from "@/components/Controls/Select";
import { common } from "@/i18n";
import text from "@/i18n/ru/groups.json";
import { defaultPageSize } from "@/pagination";
import { fullName, resources, signedAmount, type Resource, type Student } from "./model";
import { grantHistory, type HistoryFilter } from "./requests";

const options = [
    { value: undefined, label: text.allResources },
    ...resources.map(value => ({ value, label: text[value] })),
];

const sources = [
    { value: "ALL", label: text.allSources },
    { value: "AUTO", label: text.automatic },
    { value: "MANUAL", label: text.grantSources.MANUAL },
] satisfies { value: HistoryFilter["source"]; label: string }[];

export default function GrantHistory({ userId, groupId, student, initialResource, onClose }: {
    userId: number; groupId: number; student: Student; initialResource?: Resource; onClose: () => void;
}) {
    const client = useQueryClient();
    const [filter, setFilter] = useState<HistoryFilter>({
        page: 1, size: defaultPageSize, source: "ALL", resource: initialResource,
    });
    const query = useQuery({
        queryKey: ["group-grants", userId, groupId, student.id, filter],
        queryFn: ({ signal }) => grantHistory(client, userId, groupId, student.id, filter, signal),
        retry: false, gcTime: 0, networkMode: "always",
    });
    const count = query.data?.count;
    return <Dialog title={text.history} onClose={onClose} className="group-history"
        footer={count !== undefined && count > defaultPageSize && <Pagination
            page={filter.page} size={filter.size} total={count}
            onChange={(page, size) => setFilter({ ...filter, page, size })} />}>
        <div className="group-history__tools">
            <div><strong>{fullName(student)}</strong><small>@{student.username.replace(/^@+/, "")}</small></div>
            <button type="button" className="maze-button maze-button--icon maze-button--quiet"
                aria-label={text.refreshHistory} title={text.refreshHistory} disabled={query.isFetching}
                onClick={() => void query.refetch()}><Icon name="refresh" /></button>
            <div className="group-history__filters">
                <Select label={text.resource} options={options} value={filter.resource}
                    onChange={resource => setFilter({ ...filter, page: 1, resource })} />
                <Select label={text.source} options={sources} value={filter.source}
                    onChange={source => setFilter({ ...filter, page: 1, source })} />
            </div>
        </div>
        {filter.source !== "MANUAL" && filter.resource !== "coins" &&
            <p className="group-history__hint">{text.historyHint}</p>}
        {query.isPending ? <p role="status">{common.loading}</p>
            : query.error ? <p className="maze-error" role="alert">{query.error.message}</p>
            : !count ? <p role="status">{filter.resource || filter.source !== "ALL" ? text.noFilteredGrants : text.noGrants}</p>
            : query.data.results.map(row => (
                <details key={row.request_id}>
                    <summary>
                        <strong data-resource={row.resource} data-deduct={row.amount < 0 || undefined}>
                            {text[row.resource]} {signedAmount(row.amount)}
                        </strong>
                        {row.created_at ? <GameTime at={row.created_at} /> : <span>{text.earlier}</span>}
                        <span className="group-history__reason">
                            {row.administrator
                                ? <>{text.grantSources.MANUAL} · <span title={text.issuer}>@{row.administrator.replace(/^@+/, "")}</span>
                                    {" · "}{row.group_name ?? text.deletedGroup}</>
                                : <>{text.automatic} · {text.grantSources[row.source]}
                                    {row.group_name && " · " + row.group_name}</>}
                            {row.detail && <span className="group-history__detail">{row.detail}</span>}
                        </span>
                        <Icon name="chevron" />
                    </summary>
                    <div>{text.operationId} <code>{row.request_id}</code></div>
                </details>
            ))}
    </Dialog>;
}
