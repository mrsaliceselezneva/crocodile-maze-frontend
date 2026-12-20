import Icon from "@/components/Controls/Icon";
import { monsters } from "@/i18n";
import type { GameMonster } from "./monster";

export default function Intelligence({ value, accessible = false }: { value: GameMonster["intelligence"]; accessible?: boolean }) {
    return (
        <span className="monster-intelligence" role="img" aria-hidden={!accessible} aria-label={monsters.intelligence[value]}
            title={monsters.intelligence[value]}>
            <Icon name={value === "MOBILE" ? "minus" : "brain"} />
            {value === "SMART" && <Icon name="brain" />}
        </span>
    );
}
