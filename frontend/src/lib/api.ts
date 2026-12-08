import type {
    AlertWithInvoice,
    ConfigView,
    DecisionKind,
    DecisionResponse,
    InvoiceDetail,
    InvoiceView,
    PayeesView,
    PolicyView,
    ReceiptView,
} from "./types";

export class ApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = "ApiError";
    }
}

export interface ApiOptions {
    baseUrl: string;
    token?: string | undefined;
    fetchImpl?: typeof fetch;
}

export function createApi(options: ApiOptions) {
    const base = options.baseUrl.replace(/\/$/, "");
    const doFetch = options.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

    async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
        const headers = new Headers(init.headers);
        if (options.token) headers.set("authorization", `Bearer ${options.token}`);
        let response: Response;
        try {
            response = await doFetch(`${base}${path}`, { ...init, headers });
        } catch {
            throw new ApiError(`Cannot reach the Vouch agent at ${base}`, 0);
        }
        const text = await response.text();
        let body: unknown = undefined;
        if (text.length > 0) {
            try {
                body = JSON.parse(text);
            } catch {
                body = undefined;
            }
        }
        if (!response.ok) {
            const message =
                body && typeof body === "object" && "error" in body && typeof (body as { error: unknown }).error === "string"
                    ? (body as { error: string }).error
                    : `Request failed with status ${response.status}`;
            throw new ApiError(message, response.status);
        }
        return body as T;
    }

    const json = (data: unknown): RequestInit => ({
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
    });

    return {
        baseUrl: base,
        config: () => request<ConfigView>("/api/config"),
        policy: () => request<PolicyView>("/api/policy"),
        payees: () => request<PayeesView>("/api/payees"),
        invoices: (limit = 100) =>
            request<{ serverTime: number; invoices: InvoiceView[] }>(`/api/invoices?limit=${limit}`),
        invoice: (id: number) => request<InvoiceDetail>(`/api/invoices/${id}`),
        invoiceReceipts: (id: number) => request<{ receipts: ReceiptView[] }>(`/api/invoices/${id}/receipts`),
        alerts: (status?: "pending" | "decided" | "expired") =>
            request<{ serverTime: number; alerts: AlertWithInvoice[] }>(`/api/alerts${status ? `?status=${status}` : ""}`),
        receipts: (limit = 50) => request<{ receipts: ReceiptView[]; total: string }>(`/api/receipts?limit=${limit}`),
        decide: (alertId: number, decision: DecisionKind) =>
            request<DecisionResponse>(`/api/alerts/${alertId}/decision`, json({ decision })),
        ingestText: (body: { filename: string; text: string; sender?: string }) =>
            request<{ duplicate: boolean; invoice: InvoiceView }>("/api/invoices", json(body)),
        upload: async (file: File, sender?: string) => {
            const bytes = await file.arrayBuffer();
            const headers: Record<string, string> = { "x-filename": file.name, "content-type": file.type || "application/octet-stream" };
            if (sender) headers["x-sender"] = sender;
            return request<{ duplicate: boolean; invoice: InvoiceView }>("/api/invoices/upload", {
                method: "POST",
                headers,
                body: bytes,
            });
        },
        retry: (id: number) => request<{ invoice: InvoiceView }>(`/api/invoices/${id}/retry`, { method: "POST" }),
        sync: (id: number) => request<{ changed: boolean; invoice: InvoiceView }>(`/api/invoices/${id}/sync`, { method: "POST" }),
        streamUrl: () => `${base}/api/stream${options.token ? `?token=${encodeURIComponent(options.token)}` : ""}`,
    };
}

export type Api = ReturnType<typeof createApi>;

export const defaultApi: Api = createApi({
    baseUrl: import.meta.env.VITE_API_URL ?? "http://localhost:8787",
    token: import.meta.env.VITE_API_TOKEN || undefined,
});
