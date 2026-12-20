import { useEffect, useState } from "react";

export function useSearchDelay(search: string) {
    const [submitted, setSubmitted] = useState(search);
    useEffect(() => {
        if (submitted === search) return;
        const timer = window.setTimeout(() => setSubmitted(search), search ? 250 : 0);
        return () => window.clearTimeout(timer);
    }, [search, submitted]);
    return !!search && search !== submitted;
}
