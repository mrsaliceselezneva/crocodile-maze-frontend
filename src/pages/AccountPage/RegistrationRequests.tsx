import { useLayoutEffect, useRef, useState } from "react";
import { LeftOutlined, ReloadOutlined, RightOutlined, SearchOutlined } from "@ant-design/icons";
import { Button, Input } from "antd";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account, common } from "@/i18n";
import CodeforcesHandle from "./CodeforcesHandle";
import RequestActions from "./RequestActions";
import StudentTabs from "./StudentTabs";
import { useRegistrationDecision, type useRegistrationRequests } from "./useRegistrationRequests";
import "./RegistrationRequests.css";

type Props = {
    adminId: number;
    requests: ReturnType<typeof useRegistrationRequests>;
    requestsOnly?: boolean;
};

const text = account.requests;

export default function RegistrationRequests({ adminId, requests, requestsOnly }: Props) {
    const { filter, setFilter, query, rows, pages, paged } = requests;
    const { status, page } = filter;
    const [search, setSearch] = useState("");
    const start = useRef<HTMLElement>(null);
    const decision = useRegistrationDecision(adminId);
    const term = search.trim().replace(/^@+/, "");
    const searching = filter.search !== term;
    const notice = decision.isSuccess ? text[decision.data].split("{handle}") : null;
    const registered = status === "APPROVED";

    useLayoutEffect(() => {
        if (!searching) return;
        const apply = () => setFilter(current => ({ ...current, search: term, page: 1 }));
        if (!paged || !term) return apply();
        const timer = window.setTimeout(apply, 250);
        return () => window.clearTimeout(timer);
    }, [term, searching, paged, setFilter]);

    function changePage(next: number) {
        setFilter({ ...filter, page: next });
        start.current?.scrollIntoView({ block: "start" });
    }

    let empty = term ? text.noMatches : text.empty[status];
    if (query.data && !query.data.paged) {
        if (status === "APPROVED") empty = text.studentsUnavailable;
        if (status === "REJECTED" && query.data.rows.every(row => row.registration_status === undefined)) {
            empty = text.rejectionsUnavailable;
        }
    }

    return (
        <section className="requests" ref={start} aria-label={account.sections.students}>
            <div className="requests__tools">
                <StudentTabs requestsOnly={requestsOnly} value={status} onChange={next => {
                    if (next === status) return;
                    setSearch("");
                    setFilter({ status: next, search: "", page: 1 });
                    if (!decision.isPending) decision.reset();
                }} />
                <Input
                    type="search"
                    aria-label={text.search}
                    placeholder={text.search}
                    prefix={<SearchOutlined aria-hidden="true" />}
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                />
                <Button
                    aria-label={text.refresh}
                    title={text.refresh}
                    icon={<ReloadOutlined />}
                    disabled={query.isFetching || decision.isPending || searching}
                    onClick={() => void query.refetch()}
                />
            </div>
            <div id="students-panel" className="requests__panel" role="tabpanel" aria-labelledby={`students-${status}`}>
                {query.error && (
                    <p className="requests__error" role="alert">
                        {query.error.message}
                        <Button disabled={query.isFetching} onClick={() => void query.refetch()}>{common.retry}</Button>
                    </p>
                )}
                {decision.error && <p className="requests__error" role="alert">{decision.error.message}</p>}
                {notice && decision.variables && (
                    <p className={`requests__notice requests__notice--${decision.data}`} role="status">
                        {notice[0]}<CodeforcesHandle username={decision.variables.username} />{notice[1]}
                    </p>
                )}
                {(query.isPending || searching) && <p className="requests__empty" role="status">{common.loading}</p>}
                {!searching && rows && (rows.length === 0 ? (
                    <p className="requests__empty" role="status">{empty}</p>
                ) : (
                    <table className="requests__table" aria-label={text.tabs[status]}>
                        <thead>
                            <tr>
                                <th scope="col">{text.student}</th>
                                <th scope="col">{account.profile.codeforces}</th>
                                <th scope="col">{registered ? text.status : text.action}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map(row => (
                                <tr key={row.id}>
                                    <th scope="row">
                                        <div className="requests__student">
                                            <DiceAvatar avatar={row.avatar} />
                                            <span>{[row.first_name, row.last_name].filter(Boolean).join(" ") || text.unnamed}</span>
                                        </div>
                                    </th>
                                    <td className="requests__handle">
                                        <CodeforcesHandle username={row.username} />
                                    </td>
                                    <td>
                                        {registered
                                            ? <span className="requests__registered">{text.registered}</span>
                                            : <RequestActions row={row} decision={decision} />}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ))}
                {!searching && pages > 1 && (
                    <nav className="requests__pages" aria-label={text.pagination}>
                        <Button aria-label={text.previous} icon={<LeftOutlined />} disabled={page <= 1}
                            onClick={() => changePage(page - 1)} />
                        <span aria-live="polite">{page} / {pages}</span>
                        <Button aria-label={text.next} icon={<RightOutlined />} disabled={page >= pages}
                            onClick={() => changePage(page + 1)} />
                    </nav>
                )}
            </div>
        </section>
    );
}
