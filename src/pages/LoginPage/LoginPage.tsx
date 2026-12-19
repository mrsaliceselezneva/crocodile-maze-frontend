import { useState } from "react";
import { EyeInvisibleOutlined } from "@ant-design/icons";
import { Button, Form, Input } from "antd";
import { Link, useLocation, useNavigate } from "react-router";
import { FieldErrors, register as registerGuest, type LoginFields, type RegistrationFields } from "@/api/auth";
import CardScene from "@/components/CardScene/CardScene";
import TorchArt from "@/components/TorchArt/TorchArt";
import entrance from "@/assets/maze/entrance.png";
import "./LoginPage.css";

type Props = {
    register?: boolean;
    onLogin: (credentials: LoginFields) => Promise<void>;
};

const textRules = (message: string) => [
    { required: true, whitespace: true, message },
    { max: 150, message: "Используй не больше 150 символов." },
];

const passwordRules = [
    { min: 8, message: "Введи не меньше 8 символов." },
    { pattern: /^[A-Za-z0-9!@#$%_-]+$/, message: "Допустимы латинские буквы, цифры и !@#$%_- без пробелов." },
    { pattern: /[^0-9]/, message: "Пароль не может состоять только из цифр." },
];

export default function LoginPage({ register = false, onLogin }: Props) {
    const [form] = Form.useForm<RegistrationFields>();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const { state } = useLocation();
    const navigate = useNavigate();
    const action = register ? "Зарегистрироваться" : "Войти";
    const switchText = register ? "Войти" : "Зарегистрироваться";
    const title = register ? "Регистрация" : "Вход";

    async function submit(values: RegistrationFields) {
        if (loading) return;
        setLoading(true);
        setError("");
        const username = values.username.trim();
        const credentials = { username, password: values.password };
        let created = false;
        try {
            if (register) {
                await registerGuest({
                    ...credentials,
                    first_name: values.first_name.trim(),
                    last_name: values.last_name.trim(),
                });
                created = true;
            }
            await onLogin(credentials);
        } catch (reason) {
            if (created) {
                // Регистрация и вход — два отдельных запроса. Не отправляем заявку повторно.
                navigate("/login", { replace: true, state: { from: state?.from, registered: username } });
            } else if (reason instanceof FieldErrors) {
                form.setFields(Object.entries(reason.fields).map(([name, errors]) => ({
                    name: name as keyof RegistrationFields,
                    errors,
                })));
            } else {
                setError(reason instanceof Error ? reason.message : "Не удалось отправить форму.");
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
                        <p className="login-card__notice" role="status">
                            Заявка отправлена. Войти автоматически не получилось. Введи пароль ещё раз.
                        </p>
                    )}
                    <Form
                        form={form}
                        name={register ? "register" : "login"}
                        layout="vertical"
                        size="large"
                        requiredMark={false}
                        disabled={loading}
                        initialValues={{ username: state?.registered }}
                        onFinish={submit}
                        onValuesChange={() => setError("")}
                        scrollToFirstError={{ focus: true }}
                    >
                        {register && (
                            <div className="login-card__names">
                                <Form.Item label="Имя" name="first_name" rules={textRules("Введи имя.")}>
                                    <Input autoComplete="given-name" />
                                </Form.Item>
                                <Form.Item label="Фамилия" name="last_name" rules={textRules("Введи фамилию.")}>
                                    <Input autoComplete="family-name" />
                                </Form.Item>
                            </div>
                        )}
                        <Form.Item label="Хендл Codeforces" name="username" rules={textRules("Введи хендл.")}>
                            <Input autoComplete="username" autoCapitalize="none" spellCheck={false} />
                        </Form.Item>
                        <Form.Item
                            label="Пароль"
                            name="password"
                            validateFirst
                            extra={register && "От 8 символов. Латинские буквы, цифры и !@#$%_-"}
                            rules={[
                                { required: true, message: "Введи пароль." },
                                ...(register ? passwordRules : []),
                            ]}
                        >
                            <Input.Password
                                autoComplete={register ? "new-password" : "current-password"}
                                iconRender={visible => visible
                                    ? <EyeInvisibleOutlined />
                                    : <span className="login-card__eye" />}
                            />
                        </Form.Item>
                        {error && <p className="form-error" role="alert">{error}</p>}
                        <Button type="primary" htmlType="submit" loading={loading} disabled={false}>
                            {action}
                            <span className="login-card__arrow" aria-hidden="true" />
                        </Button>
                    </Form>
                    <p className="login-card__switch">
                        {register ? "Уже есть аккаунт? " : "Нет аккаунта? "}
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
