import { ZERO_ADDRESS } from "../lib/types";

export function diffChars(base: string, other: string): { ch: string; same: boolean }[] {
    const a = base.toLowerCase();
    const b = other.toLowerCase();
    return Array.from(other).map((ch, index) => ({ ch, same: a[index] === b[index] }));
}

export function PayeeDiff({ confirmed, claimed, previous }: { confirmed: string | undefined; claimed: string | null | undefined; previous?: string | undefined }) {
    if (!claimed) return null;
    const hasConfirmed = Boolean(confirmed) && confirmed?.toLowerCase() !== ZERO_ADDRESS;
    const matches = hasConfirmed && confirmed?.toLowerCase() === claimed.toLowerCase();
    return (
        <div className="diff" aria-label="Payee address comparison">
            <div className="diff-row">
                <span className="mono-label muted">CONFIRMED PAYEE</span>
                <code className="diff-code">{hasConfirmed ? confirmed : "none on file"}</code>
            </div>
            <div className="diff-row">
                <span className={`mono-label ${matches ? "green" : "orange"}`}>THIS INVOICE ASKS FOR</span>
                <code className="diff-code">
                    {hasConfirmed && !matches
                        ? diffChars(confirmed as string, claimed).map((part, index) => (
                            <span key={index} className={part.same ? undefined : "diff-changed"}>
                                {part.ch}
                            </span>
                        ))
                        : claimed}
                </code>
            </div>
            {previous && previous.toLowerCase() !== ZERO_ADDRESS && !matches ? (
                <div className="diff-row">
                    <span className="mono-label muted">PREVIOUS PAYEE</span>
                    <code className="diff-code diff-dim">{previous}</code>
                </div>
            ) : null}
        </div>
    );
}
