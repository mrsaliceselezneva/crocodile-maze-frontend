import { useId } from "react";
import { admissionRoles, type AdmissionRole } from "@/api/auth";
import Icon from "@/components/Controls/Icon";
import { adminUsers as text } from "@/i18n";
import "./AdmissionRolePicker.css";

type Props = {
    role: AdmissionRole;
    hint: string;
    error?: string;
    disabled: boolean;
    onChange: (role: AdmissionRole) => void;
};

export default function AdmissionRolePicker({ role, hint, error, disabled, onChange }: Props) {
    const helpId = useId();
    return (
        <fieldset className="admission-role" disabled={disabled}>
            <legend>{text.columns.role}</legend>
            <div className="admission-role__options">
                {admissionRoles.map(option => (
                    <label key={option} className="maze-button">
                        <input
                            type="radio" name="role" value={option} checked={role === option}
                            aria-invalid={!!error} aria-describedby={helpId} onChange={() => onChange(option)}
                        />
                        <Icon name={option === "TEACHER" ? "teacher" : "student"} />
                        {text.roles[option]}
                    </label>
                ))}
            </div>
            <small id={helpId} aria-live="polite" className={error ? "maze-error" : undefined}>
                {error || hint}
            </small>
        </fieldset>
    );
}
