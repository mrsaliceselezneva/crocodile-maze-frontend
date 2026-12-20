import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminApiError, adminRequest } from "@/api/admin";
import Dialog from "@/components/Controls/Dialog";
import ItemCard from "@/components/ItemCard/ItemCard";
import { common, items as text } from "@/i18n";
import ItemFields from "./ItemFields";
import { useItemImage } from "./useItemImage";
import {
    imageRequest, initialDraft, normalizeDraft, templateRequest, validateDraft,
    type Editor, type Item, type SavedTemplate,
} from "./model";
import "./ItemEditor.css";

type Props = {
    userId: number;
    editor: Editor;
    close: () => void;
    onSaved: () => void;
};

export default function ItemEditor({ userId, editor, close, onSaved }: Props) {
    const client = useQueryClient();
    const [values, setValues] = useState(() => initialDraft(editor));
    const [errors, setErrors] = useState<Record<string, string>>({});
    const errorBanner = useRef<HTMLDivElement>(null);
    const draft = normalizeDraft(values);
    const image = useItemImage(userId, editor.mode === "create" ? undefined : editor.item);
    const [saved, setSaved] = useState<SavedTemplate>();
    const [partial, setPartial] = useState(false);
    const unavailable = image.reading || image.invalid
        || (editor.mode === "copy" && image.useOriginal && !image.original.data);
    const save = useMutation({
        retry: false,
        networkMode: "always",
        gcTime: 0,
        mutationFn: async () => {
            setPartial(false);
            const request = templateRequest(editor, draft, saved);
            const artwork = imageRequest(editor, image.file, image.original.data);
            let id = saved?.id;
            if (request) {
                const item = await adminRequest<Item>(client, userId, request.path, request);
                if (!Number.isSafeInteger(item.id) || item.id < 1) throw new Error(text.invalidResponse);
                id = item.id;
                setSaved({ id, draft });
            }
            if (!artwork || !id) return;
            try {
                await adminRequest(client, userId, `items/${id}/image`, artwork);
            } catch (error) {
                setPartial(true);
                void client.invalidateQueries({ queryKey: ["admin-items", userId] });
                throw error;
            }
        },
        onSuccess: onSaved,
        onError(error) {
            if (error instanceof AdminApiError) {
                setErrors(Object.fromEntries(Object.entries(error.fields).map(([field, messages]) => [field, messages.join(" ")])));
            }
        },
    });

    useEffect(() => {
        const first = Object.keys(errors)[0];
        const control = first && document.getElementById(`item_${first}`);
        if (control) control.focus();
        else if (save.error) errorBanner.current?.scrollIntoView({ block: "nearest" });
    }, [errors, save.error]);

    function resetError() {
        if (save.isError) save.reset();
        if (Object.keys(errors).length) setErrors({});
    }

    return (
        <Dialog
            className="item-editor"
            title={text.title[editor.mode]}
            onClose={close}
            busy={save.isPending}
            closeOnBackdrop={false}
            footer={<>
                <button type="button" className="maze-button" disabled={save.isPending} onClick={close}>{text.cancel}</button>
                <button type="submit" form="item" className="maze-button maze-button--accent"
                    disabled={unavailable || save.isPending}>{text.save}</button>
            </>}
        >
            {save.error && (
                <div ref={errorBanner} className="maze-error" role="alert">
                    {partial ? <>{text.partial} {errors.image || save.error.message}</> : save.error.message}
                </div>
            )}
            {image.useOriginal && image.original.error && (
                <div className="maze-error" role="alert">
                    {text.imageFailed}
                    <button className="maze-button" type="button" disabled={image.original.isFetching}
                        onClick={() => void image.original.refetch()}>{common.retry}</button>
                </div>
            )}
            <div className="item-editor__columns">
                <form id="item" noValidate onSubmit={event => {
                    event.preventDefault();
                    if (save.isPending || unavailable) return;
                    const invalid = validateDraft(draft);
                    setErrors(invalid);
                    if (!Object.keys(invalid).length) save.mutate();
                }}>
                    <fieldset disabled={save.isPending}>
                        <ItemFields
                            values={values} errors={errors} disabled={save.isPending}
                            hasImage={image.useOriginal || !!image.url}
                            imageError={image.invalid ? text.badImage : errors.image}
                            onChange={patch => {
                                resetError();
                                setValues(current => ({ ...current, ...patch }));
                            }}
                            onImage={next => {
                                resetError();
                                void image.choose(next);
                            }}
                        />
                    </fieldset>
                </form>
                <aside className="item-preview" aria-label={text.preview}>
                    <h4>{text.preview}</h4>
                    <ItemCard item={{ ...draft, image: image.url }} />
                </aside>
            </div>
        </Dialog>
    );
}
