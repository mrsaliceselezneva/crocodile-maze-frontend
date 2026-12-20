import { DeleteOutlined, PlusOutlined, UploadOutlined } from "@ant-design/icons";
import { AutoComplete, Button, Checkbox, Form, Input, InputNumber, Select, Upload } from "antd";
import { items as text } from "@/i18n";
import { optionsFor } from "../options";
import { codePattern, type Draft } from "./model";

const { fields } = text;
const required = { required: true, message: text.required };
const codeRules = [required, { pattern: codePattern, message: text.invalidCode }];
const slots = optionsFor(text.slots);
const codes = optionsFor(text.effects);

type Props = {
    values: Draft;
    hasImage: boolean;
    imageError?: string;
    onImage: (file: File | null) => void;
};

export default function ItemFields({ values, hasImage, imageError, onImage }: Props) {
    return (
        <>
            <Form.Item name="name" label={fields.name} rules={[
                { ...required, whitespace: true }, { max: 150, message: text.maxName },
            ]}>
                <Input autoFocus maxLength={150} />
            </Form.Item>
            <div className="item-editor__pair">
                <Form.Item name="category" label={fields.category} rules={[required]}>
                    <Select options={optionsFor(text.categories)} />
                </Form.Item>
                <Form.Item name="rarity" label={fields.rarity} rules={[required]}>
                    <Select options={optionsFor(text.rarities)} />
                </Form.Item>
            </div>
            <Form.Item name="description" label={fields.description}>
                <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} />
            </Form.Item>
            <Form.Item label={fields.image} help={imageError} validateStatus={imageError ? "error" : undefined}>
                <div className="item-editor__upload">
                    <Upload
                        accept="image/png,image/jpeg,image/webp"
                        showUploadList={false}
                        beforeUpload={file => {
                            onImage(file);
                            return Upload.LIST_IGNORE;
                        }}
                    >
                        <Button icon={<UploadOutlined aria-hidden="true" />}>{hasImage ? text.replace : text.upload}</Button>
                    </Upload>
                    {(hasImage || imageError) && (
                        <Button type="text" title={text.removeImage} aria-label={text.removeImage}
                            icon={<DeleteOutlined aria-hidden="true" />} onClick={() => onImage(null)} />
                    )}
                    <span>{text.formats}</span>
                </div>
            </Form.Item>
            <div className="item-editor__flags">
                <Form.Item name="is_active" valuePropName="checked">
                    <Checkbox>{fields.active}</Checkbox>
                </Form.Item>
                <Form.Item name="is_usable" valuePropName="checked">
                    <Checkbox>{fields.usable}</Checkbox>
                </Form.Item>
                <Form.Item name="is_equippable" valuePropName="checked">
                    <Checkbox>{fields.equippable}</Checkbox>
                </Form.Item>
            </div>
            <div className="item-editor__pair">
                <Form.Item label={fields.maxStack} name="max_stack" rules={[
                    { ...required, type: "integer", min: 1, max: 2147483647, message: text.stackRange },
                ]}>
                    <InputNumber min={1} max={2147483647} />
                </Form.Item>
                {values.is_equippable && (
                    <Form.Item label={fields.slot} name="equipment_slot" rules={codeRules}>
                        <AutoComplete placeholder={text.slotHint} options={slots} />
                    </Form.Item>
                )}
            </div>
            <EffectFields />
        </>
    );
}

function EffectFields() {
    return (
        <Form.List name="effects" rules={[{
            validator: (_, effects: Draft["effects"]) =>
                new Set(effects.map(effect => effect.code)).size === effects.length
                    ? Promise.resolve() : Promise.reject(new Error(text.duplicateCode)),
        }]}>
            {(rows, { add, remove }, { errors }) => (
                <div className="item-effects">
                    <div className="item-effects__header">
                        <strong>{text.fields.effects}</strong>
                        <Button type="link" icon={<PlusOutlined aria-hidden="true" />}
                            onClick={() => add({ code: "", value: 1 })}>
                            {text.addEffect}
                        </Button>
                    </div>
                    <Form.ErrorList errors={errors} />
                    {rows.map(({ key, name }) => (
                        <div key={key} className="item-effects__row">
                            <Form.Item name={[name, "code"]} rules={codeRules}>
                                <AutoComplete aria-label={fields.effectType} placeholder={text.effectHint} options={codes} />
                            </Form.Item>
                            <Form.Item name={[name, "value"]} rules={[
                                { validator: (_, value) => Number.isFinite(value)
                                    ? Promise.resolve() : Promise.reject(new Error(text.effectRange)) },
                            ]}>
                                <InputNumber aria-label={fields.effectValue} />
                            </Form.Item>
                            <Button type="text" title={text.removeEffect} aria-label={`${text.removeEffect} ${name + 1}`}
                                icon={<DeleteOutlined aria-hidden="true" />} onClick={() => remove(name)} />
                        </div>
                    ))}
                </div>
            )}
        </Form.List>
    );
}
