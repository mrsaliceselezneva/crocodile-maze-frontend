import { lazy, Suspense, useState } from "react";
import crocodile from "@/assets/auth/crocodile.png";
import Dialog from "@/components/Controls/Dialog";
import { common } from "@/i18n";
import posts from "@/i18n/ru/posts.json";

const Dragon = lazy(() => import("../Posts/Dragon"));

type Props = { studentId?: number; onOpen: () => void };

export default function AccountLogo({ studentId, onOpen }: Props) {
    const [open, setOpen] = useState(false);
    const image = <img src={crocodile} width={87} alt="" draggable={false} />;
    if (studentId === undefined) return <span className="account-logo">{image}</span>;

    const title = posts.dragon.title;
    return <>
        <button type="button" className="account-logo" title={title} aria-label={title}
            aria-haspopup="dialog" aria-expanded={open} onClick={() => {
                onOpen();
                setOpen(true);
            }}>
            {image}
        </button>
        {open && <Dialog title={title} className="hoard-dialog" onClose={() => setOpen(false)} footer={null}>
            <Suspense fallback={<p role="status">{common.loading}</p>}>
                <Dragon userId={studentId} />
            </Suspense>
        </Dialog>}
    </>;
}
