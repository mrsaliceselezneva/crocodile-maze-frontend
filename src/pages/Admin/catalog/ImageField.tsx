import { useRef } from "react";
import Icon from "@/components/Controls/Icon";
import { items as text } from "@/i18n";

type Props = {
    id: string;
    hasImage: boolean;
    error?: string;
    disabled: boolean;
    onChange: (file: File | null) => void;
};

export default function ImageField({ id, hasImage, error, disabled, onChange }: Props) {
    const file = useRef<HTMLInputElement>(null);

    return (
        <div className="maze-field">
            <label htmlFor={id}>{text.fields.image}</label>
            <div className="item-editor__upload">
                <input type="file" ref={file} hidden accept="image/png,image/jpeg,image/webp" disabled={disabled}
                    onChange={event => {
                        const next = event.target.files?.[0];
                        if (next) onChange(next);
                        event.target.value = "";
                    }} />
                <button id={id} className="maze-button" type="button" disabled={disabled}
                    aria-describedby={error ? `${id}_error` : undefined} onClick={() => file.current?.click()}>
                    <Icon name="upload" />{hasImage ? text.replace : text.upload}
                </button>
                {(hasImage || error) && (
                    <button className="maze-button maze-button--quiet maze-button--icon" type="button"
                        title={text.removeImage} aria-label={text.removeImage} disabled={disabled} onClick={() => onChange(null)}>
                        <Icon name="trash" />
                    </button>
                )}
                <span>{text.formats}</span>
            </div>
            {error && <span id={`${id}_error`} className="maze-error" role="alert">{error}</span>}
        </div>
    );
}
