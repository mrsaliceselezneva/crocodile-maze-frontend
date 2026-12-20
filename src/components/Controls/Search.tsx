import { useRef } from "react";
import { common } from "@/i18n";
import Icon from "./Icon";

type Props = { label: string; value: string; onChange: (value: string) => void; maxLength?: number };

export default function Search({ label, value, onChange, maxLength = 301 }: Props) {
    const input = useRef<HTMLInputElement>(null);
    return (
        <div className="maze-search">
            <Icon name="search" />
            <input ref={input} type="search" aria-label={label} placeholder={label} maxLength={maxLength}
                value={value} onChange={event => onChange(event.target.value)} />
            {value && (
                <button type="button" aria-label={common.clearSearch} onClick={() => {
                    onChange("");
                    input.current?.focus();
                }}>
                    <Icon name="close" />
                </button>
            )}
        </div>
    );
}
