import { account } from "@/i18n";
import Dialog from "./Dialog";

type Props = {
    className: string;
    title: string;
    description?: string;
    label: string;
    disabled?: boolean;
    onConfirm: () => void;
    onClose: () => void;
};

export default function Confirm({ className, title, description, label, disabled, onConfirm, onClose }: Props) {
    return (
        <Dialog className={className} title={title} onClose={onClose} footer={
            <>
                <button type="button" className="maze-button" onClick={onClose}>{account.requests.cancel}</button>
                <button type="button" className="maze-button maze-button--accent" disabled={disabled} onClick={onConfirm}>
                    {label}
                </button>
            </>
        }>
            {description && <p>{description}</p>}
        </Dialog>
    );
}
