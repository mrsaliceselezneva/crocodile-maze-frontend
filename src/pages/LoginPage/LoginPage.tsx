import { useEffect, useRef, useState } from "react";
import { Button, Form, Input } from "antd";
import { Link, useLocation, useNavigate } from "react-router";
import { FieldErrors, register as registerGuest, type LoginFields, type RegistrationFields } from "@/api/auth";
import { passwordHint, passwordRules, textRules } from "@/auth/validation";
import { auth, errors } from "@/i18n";
import CardScene from "@/components/CardScene/CardScene";
import TorchArt from "@/components/TorchArt/TorchArt";
import entrance from "@/assets/maze/entrance.png";
import "./LoginPage.css";

type Props = {
    register?: boolean;
    onLogin: (credentials: LoginFields) => Promise<void>;
};

const { fields, validation } = auth;

export default function LoginPage({ register = false, onLogin }: Props) {
    const [form] = Form.useForm<RegistrationFields>();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const invalidField = useRef<keyof RegistrationFields | undefined>(undefined);
    const { state } = useLocation();
    const navigate = useNavigate();
    const { title, action, switchPrompt } = register ? auth.register : auth.login;
    const switchText = register ? auth.login.action : auth.register.action;

    useEffect(() => {
        // Во время запроса поля отключены, поэтому возвращаем фокус после ответа.
        if (!loading && invalidField.current) {
            form.scrollToField(invalidField.current, { focus: true, block: "nearest" });
            invalidField.current = undefined;
        }
    }, [form, loading]);

    async function submit(values: RegistrationFields) {
        if (loading) return;
        setLoading(true);
        setError("");
        const credentials = { username: values.username.trim(), password: values.password };
        let created = false;
        try {
            if (register) {
                const profile = await registerGuest({
                    ...credentials,
                    first_name: values.first_name.trim(),
                    last_name: values.last_name.trim(),
                });
                created = true;
                // Django может нормализовать написание хендла при создании пользователя.
                if (profile) credentials.username = profile.username;
            }
            await onLogin(credentials);
        } catch (reason) {
            if (created) {
                // Регистрация и вход — два отдельных запроса. Не отправляем заявку повторно.
                navigate("/login", {
                    replace: true,
                    state: { from: state?.from, registered: credentials.username },
                });
            } else if (reason instanceof FieldErrors) {
                const names = (["first_name", "last_name", "username", "password"] as const)
                    .filter(name => reason.fields[name]);
                invalidField.current = names[0];
                form.setFields(names.map(name => ({ name, errors: reason.fields[name] })));
                setError(reason.general.join(" "));
            } else {
                setError(reason instanceof Error ? reason.message : errors.submit);
            }
        } finally {
            setLoading(false);
        }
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
                    <Form
                        form={form}
                        name={register ? "register" : "login"}
                        layout="vertical"
                        size="large"
                        requiredMark={false}
                        disabled={loading}
                        aria-busy={loading}
                        initialValues={{ username: state?.registered }}
                        onFinish={submit}
                        onValuesChange={() => setError("")}
                        scrollToFirstError={{ focus: true }}
                    >
                        {register && (
                            <div className="login-card__names">
                                <Form.Item label={fields.firstName} name="first_name" rules={textRules(validation.firstNameRequired)}>
                                    <Input autoComplete="given-name" />
                                </Form.Item>
                                <Form.Item label={fields.lastName} name="last_name" rules={textRules(validation.lastNameRequired)}>
                                    <Input autoComplete="family-name" />
                                </Form.Item>
                            </div>
                        )}
                        <Form.Item label={fields.username} name="username" rules={textRules(validation.usernameRequired)}>
                            <Input autoComplete="username" autoCapitalize="none" spellCheck={false} />
                        </Form.Item>
                        <Form.Item
                            label={fields.password}
                            name="password"
                            validateFirst
                            extra={register && passwordHint}
                            rules={[
                                { required: true, message: validation.passwordRequired },
                                ...(register ? passwordRules : []),
                            ]}
                        >
                            <Input.Password
                                autoComplete={register ? "new-password" : "current-password"}
                                iconRender={visible => (
                                    <span className="login-card__eye" data-visible={visible} aria-hidden="true" />
                                )}
                            />
                        </Form.Item>
                        {error && <p className="form-error" role="alert">{error}</p>}
                        <Button type="primary" htmlType="submit" loading={loading} aria-busy={loading}>
                            {action}
                            <span className="login-card__arrow" aria-hidden="true" />
                        </Button>
                    </Form>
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
