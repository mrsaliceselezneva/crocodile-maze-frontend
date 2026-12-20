import { StopOutlined, TeamOutlined, UserAddOutlined } from "@ant-design/icons";
import { Tooltip } from "antd";
import { useState, type KeyboardEvent } from "react";
import type { RegistrationFilter } from "@/api/auth";
import { account } from "@/i18n";

type Status = RegistrationFilter["status"];
const allTabs = [
    { status: "APPROVED", Icon: TeamOutlined },
    { status: "PENDING", Icon: UserAddOutlined },
    { status: "REJECTED", Icon: StopOutlined },
] as const;

type Props = { value: Status; onChange: (value: Status) => void; requestsOnly?: boolean };

export default function StudentTabs({ value, onChange, requestsOnly }: Props) {
    const tabs = requestsOnly ? allTabs.slice(1) : allTabs;
    const [hint, setHint] = useState<Status>();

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
            {tabs.map(({ status, Icon }, index) => {
                const label = account.requests.tabs[status];
                return (
                    <Tooltip
                        key={status}
                        title={label}
                        trigger={["hover", "focus"]}
                        open={hint === status}
                        onOpenChange={open => {
                            if (open) setHint(status);
                            else setHint(current => current === status ? undefined : current);
                        }}
                    >
                        <button
                            id={`students-${status}`}
                            type="button"
                            role="tab"
                            aria-label={label}
                            aria-selected={value === status}
                            aria-controls="students-panel"
                            tabIndex={value === status ? 0 : -1}
                            onKeyDown={event => move(event, index)}
                            onClick={() => {
                                setHint(undefined);
                                onChange(status);
                            }}
                        >
                            <Icon aria-hidden="true" />
                        </button>
                    </Tooltip>
                );
            })}
        </div>
    );
}
