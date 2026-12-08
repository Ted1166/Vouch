import type { AlertRow } from "../store/types.js";
import type { Store } from "../store/db.js";

export interface HoldTimerOptions {
    store: Store;
    onExpire: (alert: AlertRow) => Promise<void>;
    now?: () => number;
    intervalMs?: number;
    onError?: (error: unknown, alert: AlertRow) => void;
}

export class HoldTimer {
    private handle: NodeJS.Timeout | undefined;
    private running = false;
    private readonly now: () => number;

    constructor(private readonly options: HoldTimerOptions) {
        this.now = options.now ?? Date.now;
    }

    start(): void {
        if (this.handle) return;
        this.handle = setInterval(() => {
            void this.tick();
        }, this.options.intervalMs ?? 1000);
        this.handle.unref();
    }

    stop(): void {
        if (this.handle) clearInterval(this.handle);
        this.handle = undefined;
    }

    async tick(at: number = this.now()): Promise<number> {
        if (this.running) return 0;
        this.running = true;
        let handled = 0;
        try {
            for (const alert of this.options.store.dueAlerts(at)) {
                try {
                    await this.options.onExpire(alert);
                    handled += 1;
                } catch (error) {
                    this.options.onError?.(error, alert);
                }
            }
        } finally {
            this.running = false;
        }
        return handled;
    }
}
