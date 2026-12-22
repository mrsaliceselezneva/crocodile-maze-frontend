import { admin } from "@/i18n";
import { creatorHandle, creatorName, type Person } from "./person";

export default function CreatorCell({ creator }: { creator?: Person | null }) {
    return (
        <td className="creator-cell" title={creatorName(creator)}>
            <span aria-hidden="true">{admin.creator} · </span>{creatorHandle(creator)}
        </td>
    );
}
