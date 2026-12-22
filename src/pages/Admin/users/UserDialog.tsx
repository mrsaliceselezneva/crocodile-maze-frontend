import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminApiError, adminRequest } from "@/api/admin";
import { acceptRejectedRegistration, admissionRoles, type AdmissionRole, type RegistrationFields } from "@/api/auth";
import { sessionQuery, withAdminAccess } from "@/auth/session";
import { passwordHint, validatePassword, validateText } from "@/auth/validation";
import PasswordToggle from "@/components/Controls/PasswordToggle";
import Dialog from "@/components/Controls/Dialog";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account, auth, errors, adminUsers as text } from "@/i18n";
import AdmissionRolePicker from "./AdmissionRolePicker";
import { actionConsequence, deleteUser, profileBody, roleChanges, type UserDialogState } from "./users";
import "./UserDialog.css";

type Props = {
    adminId: number;
    dialog: UserDialogState;
    onClose: () => void;
    onSuccess: (message: string) => void;
};
type Values = RegistrationFields & { repeat: string; confirmation: string };
type Issues = Partial<Record<keyof Values | "role", string>>;

const { fields, validation } = auth;

export default function UserDialog({ adminId, dialog, onClose, onSuccess }: Props) {
    const { action, row } = dialog;
    const client = useQueryClient();
    const form = useRef<HTMLFormElement>(null);
    const focusIssue = useRef(false);
    const [role, setRole] = useState<AdmissionRole>(admissionRoles[0]);
    const [values, setValues] = useState<Values>({
        first_name: row?.first_name ?? "", last_name: row?.last_name ?? "",
        username: row?.username ?? "", password: "", repeat: "", confirmation: "",
    });
    const [issues, setIssues] = useState<Issues>({});
    const [visible, setVisible] = useState<keyof Values>();
    const [review, setReview] = useState(false);
    const identity = action === "create" || action === "edit";
    const password = action === "create" || action === "password";
    const confirming = review || !(identity || password);
    const admission = action === "approve" || action === "accept";
    const deleting = action === "delete";
    const unconfirmed = deleting && values.confirmation !== row.username;
    const nextRole = identity || password || deleting ? null : admission ? role : roleChanges[action].target;

    async function saveUser() {
        if (action === "create") {
            await adminRequest(client, adminId, "users/", { method: "POST", body: profileBody(values, role) });
        } else if (action === "edit") {
            await adminRequest(client, adminId, `users/${row.id}/`, { method: "PATCH", body: profileBody(values) });
        } else if (deleting) {
            await deleteUser(client, adminId, row, values.confirmation);
        } else if (action === "approve") {
            await adminRequest<void>(client, adminId, `users/${row.id}/approve/`, { method: "POST", body: { role } });
        } else if (action === "accept") {
            const result = await withAdminAccess(client, adminId, access => acceptRejectedRegistration(access, row.id, role));
            if (result === "missing") {
                throw new Error(account.requests.missing.replace("{handle}", () => row.username));
            }
        } else {
            const endpoint = action === "password" ? "set-password" : roleChanges[action].endpoint;
            const body = action === "password" ? { password: values.password } : undefined;
            await adminRequest<void>(client, adminId, `users/${row.id}/${endpoint}/`, { method: "POST", body });
        }
    }

    function refreshLists() {
        return Promise.all([
            client.invalidateQueries({ queryKey: ["admin-users", adminId] }),
            client.invalidateQueries({ queryKey: ["registration-requests", adminId] }),
        ]);
    }

    function reportIssues(problems: Issues) {
        focusIssue.current = true;
        setIssues(problems);
    }

    const save = useMutation({
        mutationFn: saveUser,
        networkMode: "always",
        retry: false,
        gcTime: 0,
        async onSuccess() {
            if (row?.id === adminId) await client.invalidateQueries(sessionQuery);
            if (action !== "password") await refreshLists();
            onSuccess(action === "create" ? text.success.create[role]
                : deleting ? text.success.delete.replace("{handle}", () => row.username)
                : text.success[action].replace("{role}", text.roles[role]));
        },
        onError(error) {
            setReview(false);
            if (nextRole || deleting) void refreshLists();
            if (deleting) setValues(current => ({ ...current, confirmation: "" }));
            if (error instanceof AdminApiError) {
                const fields = Object.entries(error.fields).map(([field, messages]) => [field, messages.join(" ")]);
                reportIssues(Object.fromEntries(fields));
            }
        },
    });

    useEffect(() => {
        if (!focusIssue.current || save.isPending) return;
        focusIssue.current = false;
        form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
    }, [issues, save.isPending]);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (save.isPending || unconfirmed) return;
        const problems: Issues = {};
        if (identity) {
            problems.first_name = validateText(values.first_name, validation.firstNameRequired);
            problems.last_name = validateText(values.last_name, validation.lastNameRequired);
            problems.username = validateText(values.username, validation.usernameRequired);
        }
        if (password) {
            problems.password = validatePassword(values.password);
            if (!values.repeat || values.password !== values.repeat) problems.repeat = text.mismatch;
        }
        if (Object.values(problems).some(Boolean)) return reportIssues(problems);
        if (action === "password" && !review) {
            setVisible(undefined);
            setReview(true);
        } else save.mutate();
    }

    function field(name: keyof Values, label: string) {
        const id = `admin-user_${name}`;
        const secret = name === "password" || name === "repeat";
        const hint = name === "password" ? passwordHint : undefined;
        const error = name === "confirmation" && deleting && !row.username.startsWith(values.confirmation)
            ? text.deleteMismatch : issues[name];
        return (
            <div className="maze-field">
                <label htmlFor={id}>{label}</label>
                <div className="user-dialog__input">
                    <input
                        className="maze-input" id={id} name={name} value={values[name]} required
                        type={secret && visible !== name ? "password" : "text"}
                        autoComplete={secret ? "new-password" : "off"} autoCapitalize="none" spellCheck={false}
                        disabled={save.isPending} aria-invalid={!!error}
                        aria-describedby={error || hint ? id + "-help" : undefined}
                        onChange={event => {
                            const value = event.target.value;
                            setValues({ ...values, [name]: value });
                            if (name === "password" && value === values.repeat) {
                                setIssues({ ...issues, password: undefined, repeat: undefined });
                            } else if (issues[name]) setIssues({ ...issues, [name]: undefined });
                            if (save.error) save.reset();
                        }}
                    />
                    {secret && (
                        <PasswordToggle inputId={id} visible={visible === name} disabled={save.isPending}
                            onToggle={() => setVisible(visible === name ? undefined : name)} />
                    )}
                </div>
                {(error || hint) && (
                    <small id={id + "-help"} className={error ? "maze-error" : undefined}>{error || hint}</small>
                )}
            </div>
        );
    }

    const consequence = actionConsequence(dialog, adminId, role);
    const ok = deleting ? text.deleteForever : confirming ? text.action[action]
        : action === "create" ? text.create : action === "edit" ? text.save : text.continue;

    return (
        <Dialog
            title={deleting ? text.deleteTitle : confirming ? text.confirmTitle : text.action[action]}
            className="user-dialog" onClose={onClose} busy={save.isPending}
            footer={
                <>
                    <button className="maze-button" type="button" disabled={save.isPending}
                        onClick={review ? () => setReview(false) : onClose}>
                        {review ? text.back : account.requests.cancel}
                    </button>
                    <button className={`maze-button ${deleting ? "maze-button--primary" : "maze-button--accent"}`}
                        type="submit" form="admin-user" disabled={save.isPending || unconfirmed}>
                        {ok}
                    </button>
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
            <form id="admin-user" ref={form} onSubmit={submit} noValidate>
                {action === "create" || admission ? (
                    <AdmissionRolePicker
                        role={role} hint={consequence} error={issues.role} disabled={save.isPending}
                        onChange={option => {
                            setRole(option);
                            setIssues({ ...issues, role: undefined });
                            if (save.error) save.reset();
                        }}
                    />
                ) : confirming && <p>{consequence}</p>}
                {deleting && field("confirmation", text.deleteConfirmation.replace("{handle}", () => row.username))}
                {identity && (
                    <>
                        <div className="user-dialog__names">
                            {field("first_name", fields.firstName)}
                            {field("last_name", fields.lastName)}
                        </div>
                        {field("username", fields.username)}
                    </>
                )}
                {password && !review && (
                    <>
                        {field("password", row ? text.newPassword : fields.password)}
                        {field("repeat", text.repeatPassword)}
                    </>
                )}
                {save.error && <p className="maze-error" role="alert">{save.error.message || errors.submit}</p>}
            </form>
        </Dialog>
    );
}
