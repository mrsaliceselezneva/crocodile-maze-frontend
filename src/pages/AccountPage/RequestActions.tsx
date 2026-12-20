import { useState } from "react";
import type { RegistrationRequest } from "@/api/auth";
import Confirm from "@/components/Controls/Confirm";
import Icon from "@/components/Controls/Icon";
import { account, errors } from "@/i18n";
import type { RequestAction, useRegistrationDecision } from "./useRegistrationRequests";

type Props = {
    row: RegistrationRequest;
    decision: ReturnType<typeof useRegistrationDecision>;
};

const text = account.requests;

export default function RequestActions({ row, decision }: Props) {
    const { id, username } = row;
    const [action, setAction] = useState<RequestAction>();
    const unavailable = action === "reject" && row.registration_status !== "PENDING";
    const accept = row.registration_status === "REJECTED" ? "accept" : "approve";

    return (
        <div className="requests__actions">
            <button type="button" className={`maze-button maze-button--accent requests__${accept}`}
                aria-label={`${text[accept]} ${username}`} disabled={decision.isPending} onClick={() => setAction(accept)}>
                <Icon name="check" />{text[accept]}
            </button>
            {accept === "approve" && (
                <button type="button" className="maze-button maze-button--quiet maze-button--icon requests__reject"
                    title={text.reject} aria-label={`${text.reject} ${username}`}
                    disabled={decision.isPending} onClick={() => setAction("reject")}>
                    <Icon name="trash" />
                </button>
            )}
            {action && (
                <Confirm className="requests__confirm" label={text[action]}
                    title={text[`${action}Title`].replace("{handle}", () => username)}
                    description={unavailable ? errors.rejectionUnavailable : text[`${action}Description`]}
                    disabled={unavailable || decision.isPending} onClose={() => setAction(undefined)}
                    onConfirm={() => {
                        setAction(undefined);
                        decision.mutate({ id, username, action });
                    }} />
            )}
        </div>
    );
}
