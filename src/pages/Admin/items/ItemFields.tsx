import type { ReactNode } from "react";
import Icon from "@/components/Controls/Icon";
import Select from "@/components/Controls/Select";
import { automaticSpell, hasDamage, hasDefense, magicHint, sizeHint, spellOnly } from "@/components/ItemCard/item";
import { isSummon, summonMana } from "@/components/ItemCard/companion";
import { items as text } from "@/i18n";
import AllowedStats from "../catalog/AllowedStats";
import { optionsFor } from "../options";
import { categoryDefaults, type Draft } from "./model";

const { fields } = text;
const categories = optionsFor(text.categories);
const rarities = optionsFor(text.rarities);
const sizes = optionsFor(text.sizes);
const parts = optionsFor(text.armorParts);
const actions = optionsFor(text.actionTypes);
const magic = optionsFor(text.magicEffects);
const enchantments = magic.filter(({ value }) => !spellOnly(value));
const effectTypes = optionsFor(text.effects);

type Props = {
    values: Draft;
    errors: Record<string, string>;
    disabled: boolean;
    imageField: ReactNode;
    onChange: (patch: Partial<Draft>) => void;
};

function Field({ name, label, children, error }: { name: string; label?: string; children: ReactNode; error?: string }) {
    return (
        <div className="maze-field">
            {label && <label htmlFor={`item_${name}`}>{label}</label>}
            {children}
            {error && <span id={`item_${name}_error`} className="maze-error" role="alert">{error}</span>}
        </div>
    );
}

export default function ItemFields({ values, errors, disabled, imageField, onChange }: Props) {
    const { effects, category, magic_effect } = values;
    const spell = category === "SPELL";
    const automatic = automaticSpell(magic_effect);
    const selected = new Set(effects.map(effect => effect.code));
    const remaining = effectTypes.filter(option => !selected.has(option.value));

    function updateEffect(index: number, patch: Partial<Draft["effects"][number]>) {
        onChange({ effects: effects.map((effect, i) => i === index ? { ...effect, ...patch } : effect) });
    }

    function input(name: string, label: string) {
        return {
            id: `item_${name}`, className: "maze-input", "aria-label": label, "aria-invalid": !!errors[name],
            "aria-describedby": errors[name] ? `item_${name}_error` : undefined,
        };
    }

    function numberField(name: "damage" | "defense" | "mana_cost") {
        const value = values[name];
        return (
            <Field name={name} label={fields[name]} error={errors[name]}>
                <input {...input(name, fields[name])} type="number" inputMode="numeric"
                    readOnly={name === "mana_cost" && isSummon(magic_effect)}
                    min={name === "mana_cost" && magic_effect === "FORGED" ? 0 : 1}
                    required value={value !== null && Number.isFinite(value) ? value : ""}
                    onChange={event => onChange({ [name]: event.target.valueAsNumber })} />
            </Field>
        );
    }

    function effectOptions(code: string) {
        if (effectTypes.some(option => option.value === code)) {
            return effectTypes.filter(option => option.value === code || !selected.has(option.value));
        }
        return [{ value: code, label: code ? text.unknownEffect : text.effectHint }, ...remaining];
    }

    return (
        <>
            <Field name="name" label={fields.name} error={errors.name}>
                <input {...input("name", fields.name)} maxLength={150} value={values.name}
                    onChange={event => onChange({ name: event.target.value })} />
            </Field>
            <div className="item-editor__pair">
                <Field name="category" label={fields.category} error={errors.category}>
                    <Select id="item_category" label={fields.category} value={values.category}
                        options={values.category ? categories : [{ value: "" as const, label: text.chooseCategory }, ...categories]}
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
            {imageField}
            {values.category === "ARMOR" && <Field name="armor_part" label={fields.armor_part} error={errors.armor_part}>
                <Select id="item_armor_part" label={fields.armor_part} value={values.armor_part ?? ""}
                    options={values.armor_part ? parts : [{ value: "" as const, label: text.legacyArmor }, ...parts]}
                    disabled={disabled} onChange={armor_part => onChange({
                        armor_part, size: armor_part === "HELMET" || armor_part === "BOOTS" ? "SMALL" : values.size,
                    })} />
            </Field>}
            <div className="item-editor__stats">
                <Field name="size" label={fields.size} error={errors.size}>
                    <Select id="item_size" label={fields.size} value={values.size}
                        options={sizes} disabled={disabled || values.armor_part === "HELMET" || values.armor_part === "BOOTS"}
                        onChange={size => onChange({ size })} />
                </Field>
                {hasDamage(category) && !automatic && numberField("damage")}
                {hasDefense(values.category) && numberField("defense")}
                <Field name="action_type" label={fields.action_type} error={errors.action_type}>
                    {spell
                        ? <input {...input("action_type", fields.action_type)} readOnly value={text.spellAction} />
                        : <Select id="item_action_type" label={fields.action_type} value={values.action_type}
                            options={actions} disabled={disabled} onChange={action_type => onChange({ action_type })} />}
                </Field>
            </div>
            <p className="item-editor__size-hint">
                {sizeHint(values)}
            </p>
            {values.category === "WEAPON" && <AllowedStats id="item_allowed_stats"
                value={values.allowed_stats} hint={text.allowedStatsHint} error={errors.allowed_stats}
                onChange={allowed_stats => onChange({ allowed_stats })} />}
            <div className="item-editor__pair">
                <Field name="magic_effect" label={fields.magic_effect} error={errors.magic_effect}>
                    <Select id="item_magic_effect" label={fields.magic_effect} options={spell ? magic : enchantments} value={magic_effect ?? ""}
                        disabled={disabled} onChange={effect => onChange({
                            magic_effect: effect,
                            mana_cost: isSummon(effect) ? summonMana(effect) : spell || effect ? values.mana_cost || 1 : 0,
                            ...(spell && { damage: automaticSpell(effect) ? 0 : values.damage || 1 }),
                        })} />
                </Field>
                {(spell || magic_effect) && numberField("mana_cost")}
            </div>
            {magic_effect && <p className="item-editor__size-hint">
                {automatic && text.noDamage} {magicHint(magic_effect)} {!spell && (category === "ARMOR" ? text.armorEnchantHint : text.enchantHint)}
            </p>}
            {!spell && <div className="item-effects">
                <div className="item-effects__header">
                    <strong>{fields.effects}</strong>
                    <button type="button" className="maze-button maze-button--quiet"
                        disabled={selected.has("") || !remaining.length}
                        onClick={() => onChange({ effects: [...effects, { code: "", value: 1 }] })}>
                        <Icon name="plus" />{text.addEffect}
                    </button>
                </div>
                {errors.effects && <span className="maze-error" role="alert">{errors.effects}</span>}
                {effects.map(({ code, value }, i) => (
                    <div className="item-effects__row" key={i}>
                        <Field name={`effects_${i}_code`} error={errors[`effects_${i}_code`]}>
                            <Select id={`item_effects_${i}_code`} label={fields.effectType} value={code}
                                options={effectOptions(code)} disabled={disabled} onChange={next => updateEffect(i, { code: next })} />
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
            </div>}
        </>
    );
}
