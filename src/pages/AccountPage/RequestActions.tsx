import { CheckOutlined, DeleteOutlined } from "@ant-design/icons";
import { Button, Popconfirm } from "antd";
import type { RegistrationRequest } from "@/api/auth";
import { account, errors } from "@/i18n";
import type { RequestAction, useRegistrationDecision } from "./useRegistrationRequests";

type Props = {
    row: RegistrationRequest;
    decision: ReturnType<typeof useRegistrationDecision>;
};

const text = account.requests;

export default function RequestActions({ row, decision }: Props) {
    const { id, username } = row;

    function actionButton(action: RequestAction) {
        const reject = action === "reject";
        const unavailable = reject && row.registration_status !== "PENDING";
        const title = text[`${action}Title`];
        const description = text[`${action}Description`];
        const loading = decision.isPending && decision.variables.id === id && decision.variables.action === action;

        return (
            <Popconfirm
                title={title.replace("{handle}", () => username)}
                description={unavailable ? errors.rejectionUnavailable : description}
                placement={action === "approve" ? "top" : "topRight"}
                okText={text[action]}
                okButtonProps={{ disabled: unavailable || decision.isPending }}
                cancelText={text.cancel}
                disabled={decision.isPending}
                onConfirm={() => {
                    if (!unavailable && !decision.isPending) decision.mutate({ id, username, action });
                }}
                classNames={{ root: `requests__confirm requests__confirm--${action}` }}
            >
                <Button
                    type={reject ? "text" : "primary"}
                    className={`requests__${action}`}
                    icon={reject ? <DeleteOutlined /> : <CheckOutlined />}
                    title={reject ? text.reject : undefined}
                    aria-label={`${text[action]} ${username}`}
                    loading={loading}
                    disabled={decision.isPending && !loading}
                >
                    {!reject && text[action]}
                </Button>
            </Popconfirm>
        );
    }

    return (
        <div className="requests__actions">
            {row.registration_status === "REJECTED" ? (
                <>
                    <span className="requests__rejected">{account.request.rejected}</span>
                    {actionButton("accept")}
                </>
            ) : (
                <>
                    {actionButton("approve")}
                    {actionButton("reject")}
                </>
            )}
        </div>
    );
}
