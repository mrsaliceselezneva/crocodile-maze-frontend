import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { FieldErrors, register as registerGuest, type LoginFields, type RegistrationFields } from "@/api/auth";
import { passwordHint, validateAuthField } from "@/auth/validation";
import { auth, errors } from "@/i18n";
import CardScene from "@/components/CardScene/CardScene";
import PasswordToggle from "@/components/Controls/PasswordToggle";
import TorchArt from "@/components/TorchArt/TorchArt";
import entrance from "@/assets/maze/entrance.png";
import "./LoginPage.css";

type Props = {
    register?: boolean;
    onLogin: (credentials: LoginFields) => Promise<void>;
};

type Field = keyof RegistrationFields;
const { fields } = auth;
const loginFields = ["username", "password"] as const;
const registrationFields = ["first_name", "last_name", ...loginFields] as const;

export default function LoginPage({ register = false, onLogin }: Props) {
    const [loading, setLoading] = useState(false);
    const [visible, setVisible] = useState(false);
    const [error, setError] = useState("");
    const [issues, setIssues] = useState<FieldErrors["fields"]>({});
    const submitted = useRef<HTMLFormElement | null>(null);
    const { state } = useLocation();
    const navigate = useNavigate();
    const formId = register ? "register" : "login";
    const { title, action, switchPrompt, password } = auth[formId];
    const switchText = register ? auth.login.action : auth.register.action;

    useEffect(() => {
        if (loading || !submitted.current) return;
        const invalid = submitted.current.querySelector<HTMLInputElement>('input[aria-invalid="true"]');
        invalid?.focus({ preventScroll: true });
        invalid?.scrollIntoView({ block: "nearest" });
        submitted.current = null;
    }, [issues, loading]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (loading) return;
        submitted.current = event.currentTarget;
        const data = new FormData(event.currentTarget);
        const value = (name: Field) => String(data.get(name) ?? "");
        const problems: FieldErrors["fields"] = {};
        for (const name of register ? registrationFields : loginFields) {
            const message = validateAuthField(name, value(name), formId);
            if (message) problems[name] = [message];
        }
        setIssues(problems);
        setError("");
        if (Object.keys(problems).length) return;

        setLoading(true);
        const credentials = { username: value("username").trim(), password: value("password") };
        let created = false;
        try {
            if (register) {
                const profile = await registerGuest({
                    ...credentials,
                    first_name: value("first_name").trim(),
                    last_name: value("last_name").trim(),
                });
                created = true;
                if (profile) credentials.username = profile.username;
            }
            await onLogin(credentials);
        } catch (reason) {
            if (created) {
                navigate("/login", {
                    replace: true,
                    state: { from: state?.from, registered: credentials.username },
                });
            } else if (reason instanceof FieldErrors) {
                setIssues(reason.fields);
                setError(reason.general.join(" "));
            } else {
                setError(reason instanceof Error ? reason.message : errors.submit);
            }
        } finally {
            setLoading(false);
        }
    }

    function field(name: Field, label: string, autoComplete: string) {
        const id = formId + "_" + name;
        const secret = name === "password";
        const hint = register && secret;
        const messages = issues[name];
        return (
            <div className="login-field">
                <label htmlFor={id}>{label}</label>
                <div className={secret ? "login-password" : undefined}>
                    <input
                        id={id} name={name} type={secret && !visible ? "password" : "text"}
                        defaultValue={name === "username" ? state?.registered : undefined}
                        autoComplete={autoComplete} autoCapitalize={name === "username" || secret ? "none" : "words"}
                        spellCheck={false} required disabled={loading} aria-invalid={!!messages}
                        aria-describedby={messages || hint ? id + "-help" : undefined}
                        onChange={event => {
                            const message = validateAuthField(name, event.target.value, formId);
                            if (message !== messages?.[0] || (messages && messages.length > 1)) {
                                setIssues({ ...issues, [name]: message ? [message] : undefined });
                            }
                            if (error) setError("");
                        }}
                    />
                    {secret && (
                        <PasswordToggle inputId={id} visible={visible} disabled={loading}
                            onToggle={() => setVisible(!visible)} />
                    )}
                </div>
                {(messages || hint) && (
                    <div id={id + "-help"}>
                        {messages && <p className="login-field__error">{messages.join(" ")}</p>}
                        {hint && <p className="login-field__hint">{passwordHint}</p>}
                    </div>
                )}
            </div>
        );
    }

    return (
        <CardScene imageSrc={entrance}>
            <section className="login-card" aria-labelledby="login-title">
                <div className="login-card__art">
                    <TorchArt className="login-card__door" src={entrance} alt="" />
                </div>
                <div className="login-card__body">
                    <h1 id="login-title">{title}</h1>
                    {!register && state?.registered && (
                        <p className="login-card__notice" role="status">{auth.registered}</p>
                    )}
                    <form id={formId} noValidate aria-busy={loading} onSubmit={submit}>
                        {register && (
                            <div className="login-card__names">
                                {field("first_name", fields.firstName, "given-name")}
                                {field("last_name", fields.lastName, "family-name")}
                            </div>
                        )}
                        {field("username", fields.username, "username")}
                        {field("password", password, register ? "new-password" : "current-password")}
                        {error && <p className="form-error" role="alert">{error}</p>}
                        <button className="auth-button login-card__submit" type="submit" disabled={loading} aria-busy={loading}>
                            {loading && <span className="auth-spinner" aria-hidden="true" />}
                            {action}
                            <span className="login-card__arrow" aria-hidden="true" />
                        </button>
                    </form>
                    <p className="login-card__switch">
                        {switchPrompt}{" "}
                        {loading ? <span>{switchText}</span> : (
                            <Link to={register ? "/login" : "/register"} state={{ from: state?.from }}>
                                {switchText}
                            </Link>
                        )}
                    </p>
                </div>
            </section>
        </CardScene>
    );
}
