import type { ReactNode } from "react";

export function Card({ title, children, aside }: { title?: string; children: ReactNode; aside?: ReactNode }) {
    return (
        <section className="card">
            {title ? (
                <header className="card-head">
                    <h2 className="card-title">{title}</h2>
                    {aside}
                </header>
            ) : null}
            {children}
        </section>
    );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="kv">
            <span className="kv-label">{label}</span>
            <span className="kv-value">{children}</span>
        </div>
    );
}

export function Meter({ value, max, tone = "blue" }: { value: number; max: number; tone?: "blue" | "orange" | "red" }) {
    const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
    return (
        <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
            <div className={`meter-fill meter-${tone}`} style={{ width: `${pct}%` }} />
        </div>
    );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
    return (
        <div className="empty">
            <strong>{title}</strong>
            {children ? <span className="small muted">{children}</span> : null}
        </div>
    );
}
