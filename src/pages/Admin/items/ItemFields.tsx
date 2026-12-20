import { useRef, type ReactNode } from "react";
import Icon from "@/components/Controls/Icon";
import Select from "@/components/Controls/Select";
import { items as text } from "@/i18n";
import { optionsFor } from "../options";
import { categoryDefaults, type Draft } from "./model";

const { fields } = text;
const categories = optionsFor(text.categories);
const rarities = optionsFor(text.rarities);

type Props = {
    values: Draft;
    errors: Record<string, string>;
    disabled: boolean;
    hasImage: boolean;
    imageError?: string;
    onChange: (patch: Partial<Draft>) => void;
    onImage: (file: File | null) => void;
};

function Suggestions({ id, labels }: { id: string; labels: Record<string, string> }) {
    return (
        <datalist id={id}>
            {Object.entries(labels).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </datalist>
    );
}

function Field({ name, label, children, error }: { name: string; label?: string; children: ReactNode; error?: string }) {
    return (
        <div className="maze-field">
            {label && <label htmlFor={`item_${name}`}>{label}</label>}
            {children}
            {error && <span id={`item_${name}_error`} className="maze-error" role="alert">{error}</span>}
        </div>
    );
}

export default function ItemFields({ values, errors, disabled, hasImage, imageError, onChange, onImage }: Props) {
    const file = useRef<HTMLInputElement>(null);
    const { effects } = values;

    function updateEffect(index: number, patch: Partial<Draft["effects"][number]>) {
        onChange({ effects: effects.map((effect, i) => i === index ? { ...effect, ...patch } : effect) });
    }

    function input(name: string, label: string) {
        return {
            id: `item_${name}`, className: "maze-input", "aria-label": label, "aria-invalid": !!errors[name],
            "aria-describedby": errors[name] ? `item_${name}_error` : undefined,
        };
    }

    return (
        <>
            <Field name="name" label={fields.name} error={errors.name}>
                <input {...input("name", fields.name)} maxLength={150} value={values.name}
                    onChange={event => onChange({ name: event.target.value })} />
            </Field>
            <div className="item-editor__pair">
                <Field name="category" label={fields.category} error={errors.category}>
                    <Select id="item_category" label={fields.category} options={categories} value={values.category}
                        disabled={disabled} onChange={category => onChange({ category, ...categoryDefaults(category) })} />
                </Field>
                <Field name="rarity" label={fields.rarity} error={errors.rarity}>
                    <Select id="item_rarity" label={fields.rarity} options={rarities} value={values.rarity}
                        disabled={disabled} onChange={rarity => onChange({ rarity })} />
                </Field>
            </div>
            <Field name="description" label={fields.description} error={errors.description}>
                <textarea {...input("description", fields.description)} rows={2} value={values.description}
                    onChange={event => onChange({ description: event.target.value })} />
            </Field>
            <Field name="image" label={fields.image} error={imageError}>
                <div className="item-editor__upload">
                    <input type="file" ref={file} hidden accept="image/png,image/jpeg,image/webp" onChange={event => {
                        const next = event.target.files?.[0];
                        if (next) onImage(next);
                        event.target.value = "";
                    }} />
                    <button id="item_image" className="maze-button" type="button" onClick={() => file.current?.click()}>
                        <Icon name="upload" />{hasImage ? text.replace : text.upload}
                    </button>
                    {(hasImage || imageError) && (
                        <button className="maze-button maze-button--quiet maze-button--icon" type="button"
                            title={text.removeImage} aria-label={text.removeImage} onClick={() => onImage(null)}>
                            <Icon name="trash" />
                        </button>
                    )}
                    <span>{text.formats}</span>
                </div>
            </Field>
            <div className="item-editor__flags">
                <label>
                    <input type="checkbox" id="item_is_usable" checked={values.is_usable}
                        onChange={event => onChange({ is_usable: event.target.checked })} />
                    {fields.usable}
                </label>
                <label>
                    <input type="checkbox" id="item_is_equippable" checked={values.is_equippable}
                        onChange={event => onChange({ is_equippable: event.target.checked })} />
                    {fields.equippable}
                </label>
            </div>
            <div className="item-editor__pair">
                <Field name="max_stack" label={fields.maxStack} error={errors.max_stack}>
                    <input {...input("max_stack", fields.maxStack)} type="number" min={1} max={2147483647}
                        value={Number.isFinite(values.max_stack) ? values.max_stack : ""}
                        onChange={event => onChange({ max_stack: event.target.valueAsNumber })} />
                </Field>
                {values.is_equippable && (
                    <Field name="equipment_slot" label={fields.slot} error={errors.equipment_slot}>
                        <input {...input("equipment_slot", fields.slot)} list="item-slots" placeholder={text.slotHint}
                            value={values.equipment_slot} onChange={event => onChange({ equipment_slot: event.target.value })} />
                        <Suggestions id="item-slots" labels={text.slots} />
                    </Field>
                )}
            </div>
            <div className="item-effects">
                <div className="item-effects__header">
                    <strong>{fields.effects}</strong>
                    <button type="button" className="maze-button maze-button--quiet"
                        onClick={() => onChange({ effects: [...effects, { code: "", value: 1 }] })}>
                        <Icon name="plus" />{text.addEffect}
                    </button>
                </div>
                {errors.effects && <span className="maze-error" role="alert">{errors.effects}</span>}
                <Suggestions id="item-codes" labels={text.effects} />
                {effects.map(({ code, value }, i) => (
                    <div className="item-effects__row" key={i}>
                        <Field name={`effects_${i}_code`} error={errors[`effects_${i}_code`]}>
                            <input {...input(`effects_${i}_code`, fields.effectType)} list="item-codes" value={code}
                                placeholder={text.effectHint} onChange={event => updateEffect(i, { code: event.target.value })} />
                        </Field>
                        <Field name={`effects_${i}_value`} error={errors[`effects_${i}_value`]}>
                            <input {...input(`effects_${i}_value`, fields.effectValue)} type="number" step="any"
                                value={Number.isFinite(value) ? value : ""}
                                onChange={event => updateEffect(i, { value: event.target.valueAsNumber })} />
                        </Field>
                        <button className="maze-button maze-button--quiet maze-button--icon" type="button"
                            title={text.removeEffect} aria-label={`${text.removeEffect} ${i + 1}`}
                            onClick={() => onChange({ effects: effects.filter((_, n) => n !== i) })}>
                            <Icon name="trash" />
                        </button>
                    </div>
                ))}
            </div>
        </>
    );
}
