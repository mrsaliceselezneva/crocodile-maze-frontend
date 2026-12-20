import Icon from "@/components/Controls/Icon";
import type { GameMonster } from "./monster";

export default function MonsterArt({ image, kind }: { image: string | null; kind: GameMonster["kind"] }) {
    return (
        <div className="monster-art" aria-hidden="true">
            {image ? <img src={image} alt="" /> : kind === "MIMIC"
                ? <Icon name="chest" /> : <span className="account-icon account-icon--monster" />}
        </div>
    );
}
