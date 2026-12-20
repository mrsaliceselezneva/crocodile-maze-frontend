import { auth } from "@/i18n";
import "./PasswordToggle.css";

type Props = {
    inputId: string;
    visible: boolean;
    disabled: boolean;
    onToggle: () => void;
};

export default function PasswordToggle({ inputId, visible, disabled, onToggle }: Props) {
    return (
        <button type="button" className="password-toggle" disabled={disabled}
            aria-label={visible ? auth.hidePassword : auth.showPassword}
            aria-controls={inputId} data-visible={visible}
            onMouseDown={event => event.preventDefault()} onClick={onToggle}>
            <span className="password-toggle__icon" aria-hidden="true" />
        </button>
    );
}
