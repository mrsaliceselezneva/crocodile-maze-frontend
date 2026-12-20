import { useLayoutEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import Icon from "./Icon";
import { usePopover } from "./usePopover";

type Props<T> = {
    id?: string;
    label: string;
    value: T;
    options: { value: T; label: string; icon?: ReactNode }[];
    disabled?: boolean;
    onChange: (value: T) => void;
};

export default function Select<T extends string | number | undefined>({
    id, value, options, label, disabled, onChange,
}: Props<T>) {
    const menu = usePopover();
    const selected = Math.max(0, options.findIndex(item => item.value === value));
    const [active, setActive] = useState(selected);
    const current = options[selected];
    const popup = menu.popup;
    useLayoutEffect(() => {
        if (menu.open) popup.current?.children[active]?.scrollIntoView({ block: "nearest" });
    }, [menu.open, active, popup]);

    function toggle() {
        setActive(selected);
        menu.setOpen(!menu.open);
    }

    function choose(index: number) {
        menu.setOpen(false);
        menu.trigger.current?.focus();
        if (index !== selected) onChange(options[index].value);
    }

    function onKey(event: KeyboardEvent<HTMLButtonElement>) {
        if (event.key === "Tab") {
            menu.setOpen(false);
            return;
        }
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (menu.open) choose(active);
            else toggle();
            return;
        }
        const index = menu.open ? active : selected;
        const keys: Record<string, number> = {
            ArrowDown: Math.min(options.length - 1, index + 1),
            ArrowUp: Math.max(0, index - 1),
            Home: 0,
            End: options.length - 1,
        };
        const target = keys[event.key] ?? (event.key.length === 1
            ? options.findIndex(item => item.label.toLowerCase().startsWith(event.key.toLowerCase())) : -1);
        if (target < 0) return;
        event.preventDefault();
        menu.setOpen(true);
        setActive(target);
    }

    return (
        <div className="maze-select">
            <button type="button" ref={menu.trigger} id={id} role="combobox" aria-label={label} disabled={disabled}
                aria-expanded={menu.open} aria-controls={menu.open ? menu.id : undefined}
                aria-activedescendant={menu.open ? menu.id + active : undefined}
                onClick={toggle} onKeyDown={onKey}>
                <span>{current?.icon}{current?.label}</span><Icon name="chevron" />
            </button>
            {menu.open && (
                <div ref={popup} popover="manual" id={menu.id} className="maze-popup" role="listbox" aria-label={label}>
                    {options.map((item, index) => (
                        <div key={item.value ?? ""} id={menu.id + index} role="option" aria-selected={selected === index}
                            data-active={index === active} onPointerMove={() => setActive(index)}
                            onMouseDown={event => event.preventDefault()} onClick={() => choose(index)}>
                            <span>{item.icon}{item.label}</span>{selected === index && <Icon name="check" />}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
