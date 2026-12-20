import { useState } from "react";
import type { User } from "@/api/auth";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import Search from "@/components/Controls/Search";
import Select from "@/components/Controls/Select";
import { useToast } from "@/components/Controls/useToast";
import { account, common, adminUsers as text } from "@/i18n";
import CodeforcesHandle from "../../AccountPage/CodeforcesHandle";
import StudentTabs from "../../AccountPage/StudentTabs";
import RegistrationRequests from "../../AccountPage/RegistrationRequests";
import { useRegistrationDecision, type useRegistrationRequests } from "../../AccountPage/useRegistrationRequests";
import { readUserFilter } from "../listFilters";
import { optionsFor } from "../options";
import { useAdminList } from "../useAdminList";
import UserDialog from "./UserDialog";
import UsersTable from "./UsersTable";
import { initialFilter, readAdminUser, userParams, type UserDialogState } from "./users";
import "./UsersPage.css";

const roles = [{ value: undefined, label: text.allRoles }, ...optionsFor(text.roles)];
const labels = account.requests;
type Props = { user: User; requests: ReturnType<typeof useRegistrationRequests> };

export default function UsersPage({ user, requests }: Props) {
    const notify = useToast();
    const [dialog, open] = useState<UserDialogState | null>(null);
    const decision = useRegistrationDecision(user.id, (result, { username, role }) => {
        const message = role ? labels[result].replace("{role}", text.roles[role]) : labels[result];
        const [start, end] = message.split("{handle}");
        notify(<>{start}<CodeforcesHandle username={username} />{end}</>,
            result === "missing" ? "info" : result === "rejected" ? "error" : "success");
    }, message => notify(message, "error"));
    const tab = requests.filter.status;
    const users = tab === "APPROVED";
    const list = useAdminList(user.id, "users", readUserFilter, userParams, readAdminUser, users);
    const { filter, update, top, reset } = list;
    const { query, searching, setSearch } = users ? list : requests;
    const { page, search } = users ? filter : requests.filter;
    const data = list.query.data;
    const pages = users ? Math.ceil((data?.count ?? 0) / filter.size) : requests.pages;
    const filtered = !!(search || filter.role);
    const canReset = filtered || filter.order !== initialFilter.order || filter.descending !== initialFilter.descending;

    function changePage(next: number) {
        if (users) list.changePage(next, filter.size);
        else {
            requests.changePage(next);
            top.current?.scrollIntoView({ block: "start" });
        }
    }

    return (
        <section className="requests admin-users" ref={top} aria-label={account.sections.users}>
            <div className="requests__tools">
                <StudentTabs value={tab} onChange={next => {
                    if (next !== tab) requests.changeTab(next);
                }} />
                <Search label={labels.search} value={search} onChange={setSearch} />
                <button className="maze-button maze-button--icon" type="button" aria-label={labels.refresh}
                    title={labels.refresh} disabled={query.isFetching || decision.isPending || searching}
                    onClick={() => void query.refetch()}><Icon name="refresh" /></button>
            </div>
            <div id="users-panel" className="requests__panel" role="tabpanel"
                aria-busy={query.isFetching} aria-labelledby={`users-${tab}`}>
                <div className="users-toolbar">
                    {users && (
                        <div className="users-filters" role="group" aria-label={text.toolbar}>
                            <button type="button" className="maze-button maze-button--primary users-create"
                                onClick={() => open({ action: "create" })}>
                                <Icon name="plus" />{text.add}
                            </button>
                            <Select label={text.columns.role} value={filter.role} options={roles}
                                onChange={role => update({ role })} />
                            {canReset && (
                                <button type="button" className="maze-button maze-button--icon" title={text.reset}
                                    aria-label={text.reset} onClick={reset}><Icon name="clear" /></button>
                            )}
                        </div>
                    )}
                    <Pagination page={page} pages={pages} total={users ? data?.count : requests.count}
                        onPage={changePage} size={users ? filter.size : undefined}
                        onSize={size => list.changePage(1, size)} />
                </div>
                {query.error && !searching && (
                    <p className="requests__error maze-error" role="alert">
                        {query.error.message}
                        <button type="button" className="maze-button" disabled={query.isFetching}
                            onClick={() => void query.refetch()}>{common.retry}</button>
                    </p>
                )}
                {(query.isPending || searching) && <p className="requests__empty" role="status">{common.loading}</p>}
                {!searching && !users && <RegistrationRequests requests={requests} decision={decision} />}
                {!searching && users && data && (data.count === 0 ? (
                    <p className="requests__empty" role="status">{filtered ? text.noMatches : text.noUsers}</p>
                ) : (
                    <UsersTable
                        rows={data.results} adminId={user.id} onOpen={open}
                        order={filter.order} descending={filter.descending}
                        onSort={order => update({ order, descending: filter.order === order && !filter.descending })}
                    />
                ))}
            </div>
            {dialog && (
                <UserDialog
                    adminId={user.id}
                    dialog={dialog}
                    onClose={() => open(null)}
                    onSuccess={message => {
                        open(null);
                        notify(message);
                        if (dialog.action === "create") reset();
                    }}
                />
            )}
        </section>
    );
}
