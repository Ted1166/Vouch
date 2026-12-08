import { useState } from "react";
import { shortAddress } from "../lib/format";

export function AddressChip({ address, href, full = false }: { address: string | null | undefined; href?: string | undefined; full?: boolean }) {
    const [copied, setCopied] = useState(false);
    if (!address) return <span className="muted">none</span>;
    const text = full ? address : shortAddress(address);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(address);
            setCopied(true);
            setTimeout(() => setCopied(false), 1400);
        } catch {
            setCopied(false);
        }
    };
    return (
        <span className="addr">
            {href ? (
                <a href={href} target="_blank" rel="noreferrer" className="addr-text" title={address}>
                    {text}
                </a>
            ) : (
                <span className="addr-text" title={address}>
                    {text}
                </span>
            )}
            <button type="button" className="addr-copy" onClick={copy} aria-label={`Copy ${address}`}>
                {copied ? "copied" : "copy"}
            </button>
        </span>
    );
}

export function explorerAddress(explorerUrl: string | null | undefined, address: string): string | undefined {
    return explorerUrl ? `${explorerUrl.replace(/\/$/, "")}/address/${address}` : undefined;
}

export function explorerTx(explorerUrl: string | null | undefined, hash: string): string | undefined {
    return explorerUrl ? `${explorerUrl.replace(/\/$/, "")}/tx/${hash}` : undefined;
}
