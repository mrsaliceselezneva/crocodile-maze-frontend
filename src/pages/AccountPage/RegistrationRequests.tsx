import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account } from "@/i18n";
import CodeforcesHandle from "./CodeforcesHandle";
import RequestActions from "./RequestActions";
import type { useRegistrationDecision, useRegistrationRequests } from "./useRegistrationRequests";

type Props = {
    requests: ReturnType<typeof useRegistrationRequests>;
    decision: ReturnType<typeof useRegistrationDecision>;
};

const text = account.requests;

export default function RegistrationRequests({ requests, decision }: Props) {
    const { rows, filter, query } = requests;
    const notice = decision.isSuccess ? text[decision.data].split("{handle}") : null;
    const legacy = !query.data?.paged && filter.status === "REJECTED"
        && query.data?.rows.every(row => row.registration_status === undefined);
    const empty = legacy ? text.rejectionsUnavailable : filter.search ? text.noMatches : text.empty[filter.status];

    return (
        <>
            {decision.error && <p className="requests__error" role="alert">{decision.error.message}</p>}
            {notice && decision.variables && (
                <p className={`requests__notice requests__notice--${decision.data}`} role="status">
                    {notice[0]}<CodeforcesHandle username={decision.variables.username} />{notice[1]}
                </p>
            )}
            {rows && (rows.length === 0 ? (
                <p className="requests__empty" role="status">{empty}</p>
            ) : (
                <table className="requests__table" aria-label={text.tabs[filter.status]}>
                    <thead>
                        <tr>
                            <th scope="col">{text.student}</th>
                            <th scope="col">{account.profile.codeforces}</th>
                            <th scope="col">{text.action}</th>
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
                                <td><RequestActions row={row} decision={decision} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            ))}
        </>
    );
}
