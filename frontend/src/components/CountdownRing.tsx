import { formatCountdown } from "../lib/format";

export function CountdownRing({ remainingMs, totalMs, active = true }: { remainingMs: number; totalMs: number; active?: boolean }) {
    const radius = 62;
    const circumference = 2 * Math.PI * radius;
    const fraction = totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0;
    const urgent = active && remainingMs <= 10_000;
    return (
        <div className={`ring ${urgent ? "ring-urgent" : ""} ${active ? "" : "ring-idle"}`} role="timer" aria-label={`${formatCountdown(remainingMs / 1000)} left to decide`}>
            <svg viewBox="0 0 150 150" width="150" height="150" aria-hidden="true">
                <circle cx="75" cy="75" r={radius} className="ring-track" />
                <circle
                    cx="75"
                    cy="75"
                    r={radius}
                    className="ring-progress"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - fraction)}
                    transform="rotate(-90 75 75)"
                />
            </svg>
            <div className="ring-text">
                <span className="ring-number">{active ? formatCountdown(remainingMs / 1000) : "0:00"}</span>
                <span className="mono-label muted ring-caption">{active ? "UNTIL AUTO-HOLD" : "CLOSED"}</span>
            </div>
        </div>
    );
}
