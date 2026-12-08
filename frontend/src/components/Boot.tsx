import { useEffect, useState } from "react";
import { Logo } from "./Logo";

export function Boot({ ready }: { ready: boolean }) {
    const [width, setWidth] = useState(4);
    useEffect(() => {
        const id = requestAnimationFrame(() => setWidth(72));
        return () => cancelAnimationFrame(id);
    }, []);
    return (
        <div className="boot" role="status" aria-live="polite" aria-label="Starting Vouch">
            <div className="boot-inner">
                <Logo size={120} />
                <p className="mono-label blue boot-sys">SYS_BOOT // VOUCH_LEVEL_ALPHA</p>
                <h1 className="boot-title">Vouch</h1>
                <p className="mono-label muted boot-sub">{ready ? "GUARD ARMED" : "INITIALIZING GUARD..."}</p>
                <div className="boot-bar">
                    <div className="boot-fill" style={{ width: ready ? "100%" : `${width}%` }} />
                </div>
            </div>
        </div>
    );
}
