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
import { fullName, resources, type Student } from "./model";
import { grantHistory, type HistoryFilter } from "./requests";

const options = [
    { value: undefined, label: text.allResources },
    ...resources.map(value => ({ value, label: text[value] })),
];

export default function GrantHistory({ userId, groupId, student, onClose }: {
    userId: number; groupId: number; student: Student; onClose: () => void;
}) {
    const client = useQueryClient();
    const [filter, setFilter] = useState<HistoryFilter>({ page: 1, size: defaultPageSize });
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
            <Select label={text.resource} options={options} value={filter.resource}
                onChange={resource => setFilter({ ...filter, page: 1, resource })} />
            <button type="button" className="maze-button maze-button--icon maze-button--quiet"
                aria-label={text.refreshHistory} title={text.refreshHistory} disabled={query.isFetching}
                onClick={() => void query.refetch()}><Icon name="refresh" /></button>
        </div>
        {query.isPending ? <p role="status">{common.loading}</p>
            : query.error ? <p className="maze-error" role="alert">{query.error.message}</p>
            : !count ? <p role="status">{filter.resource ? text.noFilteredGrants : text.noGrants}</p>
            : query.data.results.map(row => (
                <details key={row.request_id}>
                    <summary>
                        <strong data-resource={row.resource}>{text[row.resource]} +{row.amount}</strong>
                        <GameTime at={row.created_at} />
                        <span>{row.group_name ?? text.deletedGroup}</span>
                        <span title={text.issuer}>@{row.administrator.replace(/^@+/, "")}</span>
                        <Icon name="chevron" />
                    </summary>
                    <div>{text.operationId} <code>{row.request_id}</code></div>
                </details>
            ))}
    </Dialog>;
}
