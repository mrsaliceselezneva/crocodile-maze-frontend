import { useState } from "react";
import { useItemImage } from "./useItemImage";
import { Alert, Button, Form, Modal } from "antd";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminApiError, adminRequest } from "@/api/admin";
import ItemCard from "@/components/ItemCard/ItemCard";
import { common, items as text } from "@/i18n";
import ItemFields from "./ItemFields";
import {
    categoryDefaults, imageRequest, initialDraft, normalizeDraft, templateRequest,
    type Draft, type Editor, type Item, type SavedTemplate,
} from "./model";

type Props = {
    userId: number;
    editor: Editor;
    close: () => void;
    onSaved: () => void;
};

export default function ItemEditor({ userId, editor, close, onSaved }: Props) {
    const client = useQueryClient();
    const [form] = Form.useForm<Draft>();
    const [defaults] = useState(() => initialDraft(editor));
    const values = { ...defaults, ...Form.useWatch([], { form, preserve: true }) };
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
            const draft = normalizeDraft(form.getFieldsValue(true));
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
                const names = Object.keys(error.fields).filter(name => Object.keys(defaults).includes(name));
                form.setFields(names.map(name => ({ name: name as keyof Draft, errors: error.fields[name] })));
            }
        },
    });
    const serverErrors = save.error instanceof AdminApiError ? save.error.fields : {};
    const imageError = image.invalid ? text.badImage : serverErrors.image?.join(" ");
    const resetError = () => {
        if (save.isError) save.reset();
    };

    return (
        <Modal
            open centered width={870}
            className="item-editor"
            title={text.title[editor.mode]}
            okText={text.save}
            cancelText={text.cancel}
            mask={{ closable: false }}
            keyboard={!save.isPending}
            closable={!save.isPending}
            cancelButtonProps={{ disabled: save.isPending }}
            confirmLoading={save.isPending}
            okButtonProps={{ disabled: unavailable, "aria-label": text.save }}
            onCancel={close}
            onOk={() => form.submit()}
        >
            {save.error && <Alert type="error" showIcon title={partial ? text.partial : save.error.message}
                description={partial ? imageError || save.error.message : undefined} />}
            {image.useOriginal && image.original.error && (
                <Alert type="warning" showIcon title={text.imageFailed}
                    action={<Button loading={image.original.isFetching} onClick={() => void image.original.refetch()}>
                        {common.retry}
                    </Button>} />
            )}
            <div className="item-editor__columns">
                <Form
                    form={form}
                    name="item"
                    initialValues={defaults}
                    layout="vertical"
                    requiredMark={false}
                    scrollToFirstError={{ block: "nearest", focus: true }}
                    disabled={save.isPending}
                    onValuesChange={(changed: Partial<Draft>) => {
                        resetError();
                        if (changed.category) form.setFieldsValue(categoryDefaults(changed.category));
                    }}
                    onFinish={() => {
                        if (!save.isPending && !unavailable) save.mutate();
                    }}
                >
                    <ItemFields values={values} hasImage={image.useOriginal || !!image.url} imageError={imageError} onImage={next => {
                        resetError();
                        void image.choose(next);
                    }} />
                </Form>
                <aside className="item-preview" aria-label={text.preview}>
                    <h4>{text.preview}</h4>
                    <ItemCard item={{ ...normalizeDraft(values), image: image.url }} />
                </aside>
            </div>
        </Modal>
    );
}
