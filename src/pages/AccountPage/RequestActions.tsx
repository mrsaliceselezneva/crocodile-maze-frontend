import { useState } from "react";
import { admissionRoles, type AdmissionRole, type RegistrationRequest } from "@/api/auth";
import Confirm from "@/components/Controls/Confirm";
import Icon from "@/components/Controls/Icon";
import { account, adminUsers, errors } from "@/i18n";
import AdmissionRolePicker from "../Admin/users/AdmissionRolePicker";
import type { RequestAction, useRegistrationDecision } from "./useRegistrationRequests";

type Props = {
    row: RegistrationRequest;
    decision: ReturnType<typeof useRegistrationDecision>;
    onDelete?: () => void;
};

const text = account.requests;

export default function RequestActions({ row, decision, onDelete }: Props) {
    const { id, username } = row;
    const [action, setAction] = useState<RequestAction>();
    const [role, setRole] = useState<AdmissionRole>(admissionRoles[0]);
    const unavailable = action === "reject" && row.registration_status !== "PENDING";
    const accept = row.registration_status === "REJECTED" ? "accept" : "approve";

    return (
        <div className="requests__actions">
            <button type="button" className={`maze-button maze-button--accent requests__${accept}`}
                aria-label={`${text[accept]} ${username}`} disabled={decision.isPending} onClick={() => {
                    setRole(admissionRoles[0]);
                    setAction(accept);
                }}>
                <Icon name="check" />{text[accept]}
            </button>
            {accept === "approve" && (
                <button type="button" className="maze-button maze-button--quiet maze-button--icon requests__reject"
                    title={text.reject} aria-label={`${text.reject} ${username}`}
                    disabled={decision.isPending} onClick={() => setAction("reject")}>
                    <Icon name="rejected" />
                </button>
            )}
            {onDelete && (
                <button type="button" className="maze-button maze-button--quiet maze-button--icon users-delete"
                    title={adminUsers.action.delete} aria-label={`${adminUsers.action.delete} ${username}`}
                    disabled={decision.isPending} onClick={onDelete}>
                    <Icon name="trash" />
                </button>
            )}
            {action && (
                <Confirm className="requests__confirm" label={text[action]}
                    title={text[`${action}Title`].replace("{handle}", () => username)}
                    disabled={unavailable || decision.isPending} onClose={() => setAction(undefined)}
                    onConfirm={() => {
                        setAction(undefined);
                        decision.mutate(action === "reject" ? { id, username, action } : { id, username, action, role });
                    }}>
                    {action === "reject" ? (
                        <p>{unavailable ? errors.rejectionUnavailable : text.rejectDescription}</p>
                    ) : (
                        <AdmissionRolePicker
                            role={role} hint={adminUsers.consequence[action][role]}
                            disabled={decision.isPending} onChange={setRole}
                        />
                    )}
                </Confirm>
            )}
        </div>
    );
}
