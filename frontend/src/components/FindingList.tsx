import type { Finding } from "../lib/types";

const label: Record<Finding["severity"], string> = { high: "HIGH", medium: "WARN", low: "INFO" };

export function FindingList({ findings }: { findings: Finding[] }) {
    if (findings.length === 0) {
        return <p className="muted small">No warnings. Everything matched the vendor's history.</p>;
    }
    const order = { high: 0, medium: 1, low: 2 } as const;
    const sorted = [...findings].sort((a, b) => order[a.severity] - order[b.severity]);
    return (
        <ul className="findings">
            {sorted.map((finding) => (
                <li key={finding.code} className={`finding finding-${finding.severity}`}>
                    <span className="finding-badge mono-label">{label[finding.severity]}</span>
                    <span className="finding-body">
                        <strong>{finding.title}</strong>
                        <span className="finding-detail">{finding.detail}</span>
                    </span>
                </li>
            ))}
        </ul>
    );
}
