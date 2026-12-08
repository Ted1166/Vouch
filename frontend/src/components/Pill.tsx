import type { ReactNode } from "react";
import { statusMeta, type Tone } from "../lib/format";
import type { InvoiceStatus } from "../lib/types";

export function Pill({ tone, children, title }: { tone: Tone; children: ReactNode; title?: string }) {
    return (
        <span className={`pill pill-${tone}`} title={title}>
            <span className="pill-dot" aria-hidden="true" />
            {children}
        </span>
    );
}

export function StatusPill({ status }: { status: InvoiceStatus }) {
    const meta = statusMeta(status);
    return (
        <Pill tone={meta.tone} title={meta.hint}>
            {meta.label}
        </Pill>
    );
}
