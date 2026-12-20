import { useState } from "react";
import type { User } from "@/api/auth";
import Select from "@/components/Controls/Select";
import { useToast } from "@/components/Controls/useToast";
import { monsters as text } from "@/i18n";
import CatalogPage from "../catalog/CatalogPage";
import { useCatalogChange } from "../catalog/useCatalogChange";
import { readMonsterFilter } from "../listFilters";
import { optionsFor } from "../options";
import { useAdminList } from "../useAdminList";
import MonsterEditor from "./MonsterEditor";
import MonsterList from "./MonsterList";
import { listParams, readMonster, type Editor, type Filters, type Monster } from "./model";
import "./MonstersPage.css";

const behaviors = [
    { value: undefined, label: text.allBehaviors },
    ...optionsFor(text.intelligence),
    { value: "MIMIC" as const, label: text.kinds.MIMIC },
];
const ordering = [
    { value: "", label: text.newFirst },
    ...optionsFor(text.columns).flatMap(({ value, label }) => [
        { value, label: label + " ↑" }, { value: "-" + value, label: label + " ↓" },
    ]),
];

export default function MonstersPage({ user }: { user: User }) {
    const [editor, setEditor] = useState<Editor>();
    const { change, refresh } = useCatalogChange("monsters", user.id);
    const notify = useToast();
    const list = useAdminList(user.id, "monsters", readMonsterFilter, listParams, readMonster);
    const { filter, update } = list;

    function onSaved() {
        if (editor?.mode !== "edit") list.reset();
        setEditor(undefined);
        notify(text.saved);
        void refresh();
    }

    return (
        <>
            <CatalogPage<Filters, Monster> resource="monsters" list={list} busy={change.isPending}
                filtered={!!(filter.search || filter.kind || filter.intelligence)}
                onAdd={() => setEditor({ mode: "create" })}
                onToggleArchive={() => update({ archived: !filter.archived })}
                filters={<>
                    <Select label={text.fields.intelligence} options={behaviors}
                        value={filter.kind === "MIMIC" ? filter.kind : filter.intelligence}
                        onChange={choice => update(choice === "MIMIC"
                            ? { kind: choice, intelligence: undefined }
                            : { kind: undefined, intelligence: choice })} />
                    <Select label={text.sort} options={ordering}
                        value={filter.sort ? (filter.descending ? "-" : "") + filter.sort : ""}
                        onChange={value => update({
                            sort: (value.replace(/^-/, "") || undefined) as Filters["sort"], descending: value.startsWith("-"),
                        })} />
                </>}>
                {rows => <MonsterList userId={user.id} monsters={rows} onEdit={setEditor}
                    onAction={change.mutate} busy={change.isPending} />}
            </CatalogPage>
            {editor && (
                <MonsterEditor editor={editor} userId={user.id} onSaved={onSaved} close={() => setEditor(undefined)} />
            )}
        </>
    );
}
