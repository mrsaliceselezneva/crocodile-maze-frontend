import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account, adminUsers } from "@/i18n";
import type { AdminUser } from "../Admin/users/users";
import CodeforcesHandle from "./CodeforcesHandle";
import RequestActions from "./RequestActions";
import type { useRegistrationDecision, useRegistrationRequests } from "./useRegistrationRequests";

type Props = {
    requests: ReturnType<typeof useRegistrationRequests>;
    decision: ReturnType<typeof useRegistrationDecision>;
    adminId: number;
    onDelete: (row: AdminUser) => void;
};

const text = account.requests;

export default function RegistrationRequests({ requests, decision, adminId, onDelete }: Props) {
    const { rows, filter, query } = requests;
    if (!rows) return null;
    if (!rows.length) {
        const legacy = !query.data?.paged && filter.status === "REJECTED"
            && query.data?.rows.every(row => row.registration_status === undefined);
        const empty = legacy ? text.rejectionsUnavailable : filter.search ? text.noMatches : text.empty[filter.status];
        return <p className="requests__empty" role="status">{empty}</p>;
    }

    return (
        <table className="requests__table requests__list" aria-label={text.tabs[filter.status]}>
            <thead>
                <tr>
                    <th scope="col">{adminUsers.columns.id}</th>
                    <th scope="col">{text.applicant}</th>
                    <th scope="col">{account.profile.codeforces}</th>
                    <th scope="col">{text.action}</th>
                </tr>
            </thead>
            <tbody>
                {rows.map(row => (
                    <tr key={row.id}>
                        <td className="student-id">{row.id}</td>
                        <th scope="row">
                            <div className="requests__student">
                                <DiceAvatar avatar={row.avatar} />
                                <span>{[row.first_name, row.last_name].filter(Boolean).join(" ")}</span>
                            </div>
                        </th>
                        <td className="requests__handle"><CodeforcesHandle username={row.username} /></td>
                        <td>
                            <RequestActions row={row} decision={decision}
                                onDelete={row.id === adminId || row.registration_status === null ? undefined
                                    : () => onDelete({ ...row, role: "GUEST", registration_status: row.registration_status ?? "PENDING" })} />
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
