import Icon from "@/components/Controls/Icon";
import { intelligenceLevels, type Behavior } from "./monster";

export default function Intelligence({ value }: { value: Behavior }) {
    if (value === "MIMIC") return <Icon name="chest" />;
    return (
        <span className="monster-intelligence" aria-hidden="true">
            <Icon name={intelligenceLevels[value] ? "brain" : "minus"} />
            {intelligenceLevels[value] === 2 && <Icon name="brain" />}
        </span>
    );
}
