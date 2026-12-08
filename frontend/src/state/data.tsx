import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { defaultApi, type Api } from "../lib/api";
import type {
    AlertWithInvoice,
    ConfigView,
    DecisionKind,
    DecisionResponse,
    InvoiceView,
    PayeesView,
    PolicyView,
    ReceiptView,
} from "../lib/types";

interface DataState {
    config: ConfigView | undefined;
    policy: PolicyView | undefined;
    payees: PayeesView | undefined;
    invoices: InvoiceView[];
    alerts: AlertWithInvoice[];
    receipts: ReceiptView[];
    receiptTotal: number;
    apiError: string | undefined;
    ready: boolean;
    live: boolean;
    serverOffsetMs: number;
    chainOffsetSec: number;
}

interface DataContextValue extends DataState {
    api: Api;
    refresh(): Promise<void>;
    refreshFast(): Promise<void>;
    decide(alertId: number, decision: DecisionKind): Promise<DecisionResponse>;
    serverNow(localNowMs: number): number;
    chainNow(localNowMs: number): number;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

const FAST_MS = 2500;
const SLOW_MS = 7000;

const initial: DataState = {
    config: undefined,
    policy: undefined,
    payees: undefined,
    invoices: [],
    alerts: [],
    receipts: [],
    receiptTotal: 0,
    apiError: undefined,
    ready: false,
    live: false,
    serverOffsetMs: 0,
    chainOffsetSec: 0,
};

function reason(result: PromiseRejectedResult): string {
    return result.reason instanceof Error ? result.reason.message : "The Vouch agent is not responding";
}

export function DataProvider({ api = defaultApi, children }: { api?: Api; children: ReactNode }) {
    const [state, setState] = useState<DataState>(initial);
    const mounted = useRef(true);
    const fastBusy = useRef(false);
    const slowBusy = useRef(false);

    const patch = useCallback((update: Partial<DataState>) => {
        if (mounted.current) setState((current) => ({ ...current, ...update }));
    }, []);

    const refreshFast = useCallback(async () => {
        if (fastBusy.current) return;
        fastBusy.current = true;
        try {
            const [invoices, alerts] = await Promise.allSettled([api.invoices(100), api.alerts()]);
            const update: Partial<DataState> = {};
            if (invoices.status === "fulfilled") {
                update.invoices = invoices.value.invoices;
                update.serverOffsetMs = invoices.value.serverTime - Date.now();
                update.apiError = undefined;
            }
            if (alerts.status === "fulfilled") {
                update.alerts = alerts.value.alerts;
                update.serverOffsetMs = alerts.value.serverTime - Date.now();
            }
            if (invoices.status === "rejected" && alerts.status === "rejected") update.apiError = reason(invoices);
            patch(update);
        } finally {
            fastBusy.current = false;
        }
    }, [api, patch]);

    const refreshSlow = useCallback(async () => {
        if (slowBusy.current) return;
        slowBusy.current = true;
        try {
            const [config, policy, payees, receipts] = await Promise.allSettled([
                api.config(),
                api.policy(),
                api.payees(),
                api.receipts(60),
            ]);
            const update: Partial<DataState> = {};
            if (config.status === "fulfilled") update.config = config.value;
            if (policy.status === "fulfilled") update.policy = policy.value;
            if (payees.status === "fulfilled") {
                update.payees = payees.value;
                update.chainOffsetSec = payees.value.chainTime - Math.floor(Date.now() / 1000);
            }
            if (receipts.status === "fulfilled") {
                update.receipts = receipts.value.receipts;
                update.receiptTotal = Number(receipts.value.total);
            }
            if (config.status === "rejected") update.apiError = reason(config);
            patch(update);
        } finally {
            slowBusy.current = false;
        }
    }, [api, patch]);

    const refresh = useCallback(async () => {
        await Promise.all([refreshFast(), refreshSlow()]);
    }, [refreshFast, refreshSlow]);

    useEffect(() => {
        mounted.current = true;
        void refresh().finally(() => patch({ ready: true }));
        const fast = setInterval(() => void refreshFast(), FAST_MS);
        const slow = setInterval(() => void refreshSlow(), SLOW_MS);
        return () => {
            mounted.current = false;
            clearInterval(fast);
            clearInterval(slow);
        };
    }, [refresh, refreshFast, refreshSlow, patch]);

    useEffect(() => {
        if (typeof EventSource === "undefined") return;
        const source = new EventSource(api.streamUrl());
        const wake = () => {
            void refreshFast();
        };
        source.onopen = () => patch({ live: true });
        source.onerror = () => patch({ live: false });
        source.addEventListener("invoice", wake);
        source.addEventListener("alert", wake);
        return () => source.close();
    }, [api, refreshFast, patch]);

    const decide = useCallback(
        async (alertId: number, decision: DecisionKind) => {
            const result = await api.decide(alertId, decision);
            await Promise.all([refreshFast(), refreshSlow()]);
            return result;
        },
        [api, refreshFast, refreshSlow],
    );

    const value = useMemo<DataContextValue>(
        () => ({
            ...state,
            api,
            refresh,
            refreshFast,
            decide,
            serverNow: (local) => local + state.serverOffsetMs,
            chainNow: (local) => Math.floor(local / 1000) + state.chainOffsetSec,
        }),
        [state, api, refresh, refreshFast, decide],
    );

    return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
    const context = useContext(DataContext);
    if (!context) throw new Error("useData must be used inside DataProvider");
    return context;
}
