import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Form, Input, Modal } from "antd";
import { AdminApiError, adminRequest } from "@/api/admin";
import { acceptRejectedRegistration, type RegistrationFields } from "@/api/auth";
import { sessionQuery, withAdminAccess } from "@/auth/session";
import { passwordHint, passwordRules, textRules } from "@/auth/validation";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account, auth, errors, adminUsers as text } from "@/i18n";
import { type UserDialogState } from "./users";

type Props = {
    adminId: number;
    dialog: UserDialogState;
    onClose: () => void;
    onSuccess: () => void;
};
type Values = RegistrationFields & { repeat: string };

const { fields, validation } = auth;

export default function UserDialog({ adminId, dialog: { action, row }, onClose, onSuccess }: Props) {
    const client = useQueryClient();
    const [form] = Form.useForm<Values>();
    const [review, setReview] = useState(false);
    const identity = action === "create" || action === "edit";
    const password = action === "create" || action === "password";
    const confirming = review || !(identity || password);
    const nextRole = action === "role" ? "GUEST" : action === "approve" || action === "accept" ? "STUDENT" : null;
    const usersKey = ["admin-users", adminId];

    async function saveUser() {
        const values = form.getFieldsValue();
        if (action === "create" || action === "edit") {
            const profile = {
                first_name: values.first_name.trim(),
                last_name: values.last_name.trim(),
                username: values.username.trim(),
            };
            if (action === "create") {
                await adminRequest(client, adminId, "users/", {
                    method: "POST",
                    body: { ...profile, password: values.password },
                });
            } else {
                await adminRequest(client, adminId, `users/${row.id}/`, { method: "PATCH", body: profile });
            }
        } else if (action === "accept") {
            const result = await withAdminAccess(client, adminId, access => acceptRejectedRegistration(access, row.id));
            if (result === "missing") {
                throw new Error(account.requests.missing.replace("{handle}", () => row.username));
            }
        } else {
            const endpoint = action === "role" ? "return-to-guest" : action === "password" ? "set-password" : action;
            const body = action === "password" ? { password: values.password } : undefined;
            await adminRequest<void>(client, adminId, `users/${row.id}/${endpoint}/`, { method: "POST", body });
        }
    }

    function refreshLists() {
        return Promise.all([
            client.invalidateQueries({ queryKey: usersKey }),
            client.invalidateQueries({ queryKey: ["registration-requests", adminId] }),
        ]);
    }

    const save = useMutation({
        mutationFn: saveUser,
        networkMode: "always",
        retry: false,
        gcTime: 0,
        async onSuccess() {
            if (row?.id === adminId) await client.invalidateQueries(sessionQuery);
            if (action === "password") return onSuccess();
            await refreshLists();
            onSuccess();
        },
        onError(error) {
            setReview(false);
            if (nextRole) void refreshLists();
            if (error instanceof AdminApiError) {
                const names = Object.keys(form.getFieldsValue()) as (keyof Values)[];
                form.setFields(names.filter(name => error.fields[name]).map(name => ({ name, errors: error.fields[name] })));
            }
        },
    });

    function submit() {
        if (save.isPending) return;
        if (action === "password") setReview(true);
        else save.mutate();
    }

    const consequence = action === "password" && row.id === adminId ? text.consequence.ownPassword
        : action === "edit" ? "" : text.consequence[action];
    const ok = confirming ? text.action[action]
        : action === "create" ? text.create : action === "edit" ? text.save : text.continue;

    return (
        <Modal
            open centered width={460}
            title={confirming ? text.confirmTitle : text.action[action]}
            className="user-dialog"
            onCancel={onClose}
            keyboard={!save.isPending}
            mask={{ closable: !save.isPending }}
            closable={!save.isPending}
            footer={
                <>
                    <Button disabled={save.isPending} onClick={review ? () => setReview(false) : onClose}>
                        {review ? text.back : account.requests.cancel}
                    </Button>
                    <Button
                        type="primary" loading={save.isPending} aria-label={ok}
                        onClick={() => confirming ? save.mutate() : form.submit()}
                    >
                        {ok}
                    </Button>
                </>
            }
        >
            {row && (
                <div className="user-dialog__identity">
                    <DiceAvatar avatar={row.avatar} />
                    <strong>{row.username}</strong>
                    <span>{text.roles[row.role]}{nextRole && ` → ${text.roles[nextRole]}`}</span>
                </div>
            )}
            {(confirming || action === "create") && <p>{consequence}</p>}
            {nextRole && row && !row.is_active && <p>{text.staysBlocked}</p>}
            <Form<Values>
                name="admin-user" layout="vertical" form={form}
                hidden={confirming}
                disabled={save.isPending}
                requiredMark={false}
                initialValues={{
                    first_name: row?.first_name, last_name: row?.last_name,
                    username: row?.username,
                }}
                onFinish={submit}
                onValuesChange={() => { if (save.error) save.reset(); }}
                scrollToFirstError={{ focus: true }}
            >
                {identity && (
                    <>
                        <div className="user-dialog__names">
                            <Form.Item name="first_name" label={fields.firstName} rules={textRules(validation.firstNameRequired)}>
                                <Input autoComplete="off" />
                            </Form.Item>
                            <Form.Item name="last_name" label={fields.lastName} rules={textRules(validation.lastNameRequired)}>
                                <Input autoComplete="off" />
                            </Form.Item>
                        </div>
                        <Form.Item name="username" label={fields.username} rules={textRules(validation.usernameRequired)}>
                            <Input autoComplete="off" autoCapitalize="none" spellCheck={false} />
                        </Form.Item>
                    </>
                )}
                {password && (
                    <>
                        <Form.Item
                            name="password" label={row ? text.newPassword : fields.password} extra={passwordHint}
                            validateFirst rules={[{ required: true, message: validation.passwordRequired }, ...passwordRules]}
                        >
                            <Input.Password autoComplete="new-password" />
                        </Form.Item>
                        <Form.Item
                            name="repeat" label={text.repeatPassword} dependencies={["password"]}
                            rules={[{ validator: (_, value) => value && value === form.getFieldValue("password")
                                ? Promise.resolve() : Promise.reject(new Error(text.mismatch)) }]}
                        >
                            <Input.Password autoComplete="new-password" />
                        </Form.Item>
                    </>
                )}
            </Form>
            {save.error && <Alert type="error" showIcon title={save.error.message || errors.submit} />}
        </Modal>
    );
}
