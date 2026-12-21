import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminApiError, adminRequest } from "@/api/admin";
import { admin, common, items as text } from "@/i18n";
import ImageField from "./ImageField";
import { useCatalogImage } from "./useCatalogImage";
import { useMonsterBackground } from "../monsters/useMonsterBackground";
import {
    catalogRequest, imageRequest, type CatalogResource, type EditorMode, type SavedTemplate, type StoredTemplate,
} from "./requests";

type Options<Draft extends object> = {
    resource: CatalogResource;
    userId: number;
    mode: EditorMode;
    original?: StoredTemplate;
    draft: Draft;
    validate: (draft: Draft) => Record<string, string>;
    prepare?: (draft: Draft, saved?: SavedTemplate<Draft>) => ReturnType<typeof catalogRequest<Draft>>;
    partial: string;
    onSaved: () => void;
};

export function useCatalogEditor<Draft extends object>({
    resource, userId, mode, original, draft, validate, prepare, partial, onSaved,
}: Options<Draft>) {
    const client = useQueryClient();
    const [errors, setErrors] = useState<Record<string, string>>({});
    const errorBanner = useRef<HTMLDivElement>(null);
    const id = resource === "items" ? "item" : "monster";
    const image = useCatalogImage(resource, userId, original);
    const source = image.useOriginal ? image.original.data : image.file;
    const background = useMonsterBackground(resource === "monsters" ? source : null, !!image.file, image.url);
    const [saved, setSaved] = useState<SavedTemplate<Draft>>();
    const [imageFailed, setImageFailed] = useState(false);
    const save = useMutation({
        retry: false,
        networkMode: "always",
        gcTime: 0,
        mutationFn: async () => {
            setImageFailed(false);
            const editor = { mode, item: original };
            const request = prepare ? prepare(draft, saved) : catalogRequest(resource, editor, draft, saved);
            const artwork = imageRequest(editor, background.file ?? image.file, image.original.data);
            let target = saved?.id;
            if (request) {
                const result = await adminRequest<{ id: number }>(client, userId, request.path, request);
                if (!Number.isSafeInteger(result.id) || result.id < 1) throw new Error(admin.invalid);
                target = result.id;
                // The template and artwork are separate writes. A retry must reuse this ID.
                setSaved({ id: target, draft });
            }
            if (!artwork || !target) return;
            try {
                await adminRequest(client, userId, `${resource}/${target}/image`, artwork);
            } catch (error) {
                setImageFailed(true);
                void client.invalidateQueries({ queryKey: [`admin-${resource}`, userId] });
                if (resource === "items") void client.invalidateQueries({ queryKey: ["admin-monsters", userId] });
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
        const control = first && document.getElementById(`${id}_${first}`);
        if (control) control.focus();
        else if (save.error) errorBanner.current?.scrollIntoView({ block: "nearest" });
    }, [id, errors, save.error]);

    function clearErrors() {
        if (save.isError) save.reset();
        if (Object.keys(errors).length) setErrors({});
    }

    const disabled = save.isPending;
    const canSave = !disabled && !image.reading && !background.pending && !image.invalid
        && !(mode === "copy" && image.useOriginal && !image.original.data);
    function onSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!canSave) return;
        const invalid = validate(draft);
        setErrors(invalid);
        if (!Object.keys(invalid).length) save.mutate();
    }

    const imageField = <>
        <ImageField id={`${id}_image`} disabled={disabled} hasImage={image.useOriginal || !!image.url}
            error={image.invalid ? text.badImage : errors.image}
            onChange={next => {
                clearErrors();
                void image.choose(next);
            }} />
        {!image.invalid && background.controls}
    </>;
    const alerts = (
        <>
            {save.error && (
                <div ref={errorBanner} className="maze-error" role="alert">
                    {imageFailed ? <>{partial} {errors.image || save.error.message}</> : save.error.message}
                </div>
            )}
            {image.useOriginal && image.original.error && (
                <div className="maze-error" role="alert">
                    {text.imageFailed}
                    <button className="maze-button" type="button" disabled={image.original.isFetching}
                        onClick={() => void image.original.refetch()}>{common.retry}</button>
                </div>
            )}
        </>
    );

    return { errors, clearErrors, imageField, url: background.url,
        disabled, canSave, alerts, formProps: { id, noValidate: true, onSubmit } };
}
