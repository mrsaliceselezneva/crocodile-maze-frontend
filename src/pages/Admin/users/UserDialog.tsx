import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminApiError, adminRequest } from "@/api/admin";
import { acceptRejectedRegistration, type RegistrationFields } from "@/api/auth";
import { sessionQuery, withAdminAccess } from "@/auth/session";
import { passwordHint, validatePassword, validateText } from "@/auth/validation";
import Icon from "@/components/Controls/Icon";
import PasswordToggle from "@/components/Controls/PasswordToggle";
import Dialog from "@/components/Controls/Dialog";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account, auth, errors, adminUsers as text } from "@/i18n";
import { actionConsequence, creationRoles, profileBody, roleChanges, type CreationRole, type UserDialogState } from "./users";
import "./UserDialog.css";

type Props = {
    adminId: number;
    dialog: UserDialogState;
    onClose: () => void;
    onSuccess: (message: string) => void;
};
type Values = RegistrationFields & { repeat: string };
type Issues = Partial<Record<keyof Values | "role", string>>;

const { fields, validation } = auth;

export default function UserDialog({ adminId, dialog, onClose, onSuccess }: Props) {
    const { action, row } = dialog;
    const client = useQueryClient();
    const form = useRef<HTMLFormElement>(null);
    const focusIssue = useRef(false);
    const [role, setRole] = useState<CreationRole>(creationRoles[0]);
    const [values, setValues] = useState<Values>({
        first_name: row?.first_name ?? "", last_name: row?.last_name ?? "",
        username: row?.username ?? "", password: "", repeat: "",
    });
    const [issues, setIssues] = useState<Issues>({});
    const [visible, setVisible] = useState<keyof Values>();
    const [review, setReview] = useState(false);
    const identity = action === "create" || action === "edit";
    const password = action === "create" || action === "password";
    const confirming = review || !(identity || password);
    const nextRole = identity || password ? null : action === "accept" ? "STUDENT" : roleChanges[action].target;

    async function saveUser() {
        if (action === "create") {
            await adminRequest(client, adminId, "users/", { method: "POST", body: profileBody(values, role) });
        } else if (action === "edit") {
            await adminRequest(client, adminId, `users/${row.id}/`, { method: "PATCH", body: profileBody(values) });
        } else if (action === "accept") {
            const result = await withAdminAccess(client, adminId, access => acceptRejectedRegistration(access, row.id));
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
            onSuccess(action === "create" ? text.success.create[role] : text.success[action]);
        },
        onError(error) {
            setReview(false);
            if (nextRole) void refreshLists();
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
        if (save.isPending) return;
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
        return (
            <div className="maze-field">
                <label htmlFor={id}>{label}</label>
                <div className="user-dialog__input">
                    <input
                        className="maze-input" id={id} name={name} value={values[name]} required
                        type={secret && visible !== name ? "password" : "text"}
                        autoComplete={secret ? "new-password" : "off"} autoCapitalize="none" spellCheck={false}
                        disabled={save.isPending} aria-invalid={!!issues[name]}
                        aria-describedby={issues[name] || hint ? id + "-help" : undefined}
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
                {(issues[name] || hint) && (
                    <small id={id + "-help"} className={issues[name] ? "maze-error" : undefined}>{issues[name] || hint}</small>
                )}
            </div>
        );
    }

    const consequence = actionConsequence(dialog, adminId, role);
    const ok = confirming ? text.action[action]
        : action === "create" ? text.create : action === "edit" ? text.save : text.continue;

    return (
        <Dialog
            title={confirming ? text.confirmTitle : text.action[action]}
            className="user-dialog" onClose={onClose} busy={save.isPending}
            footer={
                <>
                    <button className="maze-button" type="button" disabled={save.isPending}
                        onClick={review ? () => setReview(false) : onClose}>
                        {review ? text.back : account.requests.cancel}
                    </button>
                    <button className="maze-button maze-button--accent" type="submit" form="admin-user" disabled={save.isPending}>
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
                {confirming && <p>{consequence}</p>}
                {action === "create" && (
                    <fieldset className="user-dialog__role" disabled={save.isPending}>
                        <legend>{text.columns.role}</legend>
                        <div className="user-dialog__options">
                            {creationRoles.map(option => (
                                <label key={option} className="maze-button">
                                    <input
                                        type="radio" name="role" value={option} checked={role === option}
                                        aria-invalid={!!issues.role} aria-describedby="admin-user_role-help"
                                        onChange={() => {
                                            setRole(option);
                                            setIssues({ ...issues, role: undefined });
                                            if (save.error) save.reset();
                                        }}
                                    />
                                    <Icon name={option === "TEACHER" ? "teacher" : "student"} />
                                    {text.roles[option]}
                                </label>
                            ))}
                        </div>
                        <small id="admin-user_role-help" aria-live="polite" className={issues.role ? "maze-error" : undefined}>
                            {issues.role || consequence}
                        </small>
                    </fieldset>
                )}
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
