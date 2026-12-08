import { useId } from "react";

export function Logo({ size = 40, title = "Vouch" }: { size?: number; title?: string }) {
    const id = useId().replace(/:/g, "");
    const shield = "M32 4 56 13v18c0 15-10 25-24 30C18 56 8 46 8 31V13Z";
    return (
        <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title}>
            <defs>
                <clipPath id={`${id}l`}>
                    <rect x="0" y="0" width="32" height="64" />
                </clipPath>
                <clipPath id={`${id}r`}>
                    <rect x="32" y="0" width="32" height="64" />
                </clipPath>
            </defs>
            <path d={shield} fill="#0b1a3b" clipPath={`url(#${id}l)`} />
            <path d={shield} fill="#f97316" clipPath={`url(#${id}r)`} />
            <path d={shield} fill="none" stroke="#2563eb" strokeWidth="4" strokeLinejoin="round" />
            <path d="m21 32 8 8 15-16" fill="none" stroke="#01030a" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}
