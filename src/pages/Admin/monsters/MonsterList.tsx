import MonsterCard from "@/components/MonsterCard/MonsterCard";
import { monsters as text } from "@/i18n";
import CatalogActions from "../catalog/CatalogActions";
import type { CatalogChange } from "../catalog/useCatalogChange";
import { useStoredImage } from "../catalog/useCatalogImage";
import type { Editor, Monster } from "./model";

type Props = {
    userId: number;
    monsters: Monster[];
    onEdit: (editor: Editor) => void;
    onAction: (action: CatalogChange) => void;
    busy: boolean;
};

function CatalogCard({ userId, monster, onEdit, onAction, busy }: Omit<Props, "monsters"> & { monster: Monster }) {
    const image = useStoredImage("monsters", userId, monster);
    return (
        <MonsterCard monster={monster} image={image.url} footer={<>
            {!monster.is_archived && !monster.is_active && (
                <button type="button" className="maze-button" disabled={busy}
                    onClick={() => onAction({ item: monster, action: "activate" })}>{text.activate}</button>
            )}
            <CatalogActions monster item={monster} busy={busy} onAction={onAction}
                onEdit={mode => onEdit({ mode, monster })} />
        </>} />
    );
}

export default function MonsterList({ monsters, ...actions }: Props) {
    return monsters.map(monster => <CatalogCard key={monster.id} monster={monster} {...actions} />);
}
