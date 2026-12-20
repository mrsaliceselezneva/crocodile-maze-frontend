import Icon from "@/components/Controls/Icon";
import type { KeyboardEvent } from "react";
import type { RegistrationFilter } from "@/api/auth";
import { account } from "@/i18n";

type Status = RegistrationFilter["status"];
const tabs = [
    { status: "APPROVED", icon: "users" },
    { status: "PENDING", icon: "addUser" },
    { status: "REJECTED", icon: "rejected" },
] as const;

type Props = { value: Status; onChange: (value: Status) => void };

export default function StudentTabs({ value, onChange }: Props) {

    function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        const keys: Record<string, number> = {
            ArrowLeft: (index + tabs.length - 1) % tabs.length,
            ArrowRight: (index + 1) % tabs.length,
            Home: 0,
            End: tabs.length - 1,
        };
        const target = keys[event.key];
        if (target === undefined) return;
        event.preventDefault();
        document.getElementById(`students-${tabs[target].status}`)?.focus();
        onChange(tabs[target].status);
    }

    return (
        <div className="requests__tabs" role="tablist" aria-label={account.sections.students}>
            {tabs.map(({ status, icon }, index) => {
                const label = account.requests.tabs[status];
                return (
                    <button
                        key={status}
                        id={`students-${status}`}
                        type="button"
                        role="tab"
                        aria-label={label}
                        aria-selected={value === status}
                        aria-controls="students-panel"
                        tabIndex={value === status ? 0 : -1}
                        onKeyDown={event => move(event, index)}
                        onClick={() => onChange(status)}
                    >
                        <Icon name={icon} />
                        <span className="requests__hint" aria-hidden="true">{label}</span>
                    </button>
                );
            })}
        </div>
    );
}
