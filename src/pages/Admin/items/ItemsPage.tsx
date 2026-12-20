import { useState } from "react";
import Select from "@/components/Controls/Select";
import { useToast } from "@/components/Controls/useToast";
import type { User } from "@/api/auth";
import { items as text } from "@/i18n";
import CatalogPage from "../catalog/CatalogPage";
import { useCatalogChange } from "../catalog/useCatalogChange";
import { readItemFilter } from "../listFilters";
import { optionsFor } from "../options";
import { useAdminList } from "../useAdminList";
import ItemEditor from "./ItemEditor";
import ItemList from "./ItemList";
import { listParams, readItem, type Editor, type Filters, type Item } from "./model";

const categories = [{ value: undefined, label: text.allCategories }, ...optionsFor(text.categories)];
const rarities = [{ value: undefined, label: text.allRarities }, ...optionsFor(text.rarities)];

export default function ItemsPage({ user }: { user: User }) {
    const { change, refresh } = useCatalogChange("items", user.id);
    const notify = useToast();
    const [editor, setEditor] = useState<Editor>();
    const list = useAdminList(user.id, "items", readItemFilter, listParams, readItem);
    const { filter, update } = list;

    function onSaved() {
        if (editor?.mode !== "edit") list.reset();
        setEditor(undefined);
        notify(text.saved);
        void refresh();
    }

    return (
        <>
            <CatalogPage<Filters, Item> resource="items" list={list} busy={change.isPending}
                filtered={!!(filter.search || filter.category || filter.rarity)}
                onAdd={() => setEditor({ mode: "create" })}
                onToggleArchive={() => update({ archived: !filter.archived })}
                filters={<>
                    <Select label={text.fields.category} value={filter.category}
                        options={categories} onChange={category => update({ category })} />
                    <Select label={text.fields.rarity} value={filter.rarity}
                        options={rarities} onChange={rarity => update({ rarity })} />
                </>}>
                {rows => <ItemList userId={user.id} items={rows} onEdit={setEditor}
                    onAction={change.mutate} busy={change.isPending} />}
            </CatalogPage>
            {editor && (
                <ItemEditor editor={editor} userId={user.id} onSaved={onSaved} close={() => setEditor(undefined)} />
            )}
        </>
    );
}
