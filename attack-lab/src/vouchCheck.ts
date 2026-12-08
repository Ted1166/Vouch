export interface VouchCheckOptions {
    apiUrl: string;
    token?: string | undefined;
    filename: string;
    bytes: Uint8Array;
    sender?: string;
    fetchImpl?: typeof fetch;
    pollMs?: number;
    timeoutMs?: number;
}

export interface VouchCheckResult {
    duplicate: boolean;
    status: string;
    findings: { severity: string; title: string; detail: string }[];
    alertMessage: string | null;
    holdsIn: number | null;
}

export async function checkWithVouch(options: VouchCheckOptions): Promise<VouchCheckResult> {
    const doFetch = options.fetchImpl ?? fetch;
    const base = options.apiUrl.replace(/\/$/, "");
    const headers = new Headers({ "x-filename": options.filename, "content-type": "application/pdf" });
    if (options.sender) headers.set("x-sender", options.sender);
    if (options.token) headers.set("authorization", `Bearer ${options.token}`);

    const upload = await doFetch(`${base}/api/invoices/upload`, { method: "POST", headers, body: options.bytes as BodyInit });
    if (!upload.ok) throw new Error(`the Vouch agent rejected the upload with status ${upload.status}`);
    const created = (await upload.json()) as { duplicate: boolean; invoice: { id: number } };

    const readHeaders = new Headers();
    if (options.token) readHeaders.set("authorization", `Bearer ${options.token}`);
    const deadline = Date.now() + (options.timeoutMs ?? 30_000);
    for (; ;) {
        const response = await doFetch(`${base}/api/invoices/${created.invoice.id}`, { headers: readHeaders });
        if (!response.ok) throw new Error(`could not read the invoice back, status ${response.status}`);
        const body = (await response.json()) as {
            invoice: {
                status: string;
                findings: { severity: string; title: string; detail: string }[];
                alert: { message: string; secondsLeft: number } | null;
            };
        };
        const status = body.invoice.status;
        if (status !== "received" && status !== "analyzing") {
            return {
                duplicate: created.duplicate,
                status,
                findings: body.invoice.findings,
                alertMessage: body.invoice.alert?.message ?? null,
                holdsIn: body.invoice.alert && status === "awaiting_decision" ? body.invoice.alert.secondsLeft : null,
            };
        }
        if (Date.now() > deadline) throw new Error("timed out waiting for the Vouch agent to check the invoice");
        await new Promise((resolve) => setTimeout(resolve, options.pollMs ?? 500));
    }
}

export function formatVouch(path: string, result: VouchCheckResult): string {
    const rows = [`VOUCH AGENT  ${path}${result.duplicate ? " (this exact file was received earlier, so this is the earlier result; use --fresh to test a new copy)" : ""}`];
    rows.push(`  STATUS          ${result.status}`);
    for (const finding of [...result.findings].sort((a, b) => a.severity.localeCompare(b.severity)).filter((f) => f.severity !== "low")) {
        rows.push(`  ${finding.severity.toUpperCase().padEnd(15)} ${finding.title}: ${finding.detail}`);
    }
    if (result.alertMessage) {
        rows.push(`  RADIO CALL      ${result.alertMessage}`);
        if (result.holdsIn !== null) rows.push(`  DEFAULT         hold fires in ${result.holdsIn}s if nobody answers`);
    }
    return rows.join("\n");
}

export async function agentReachable(apiUrl: string, fetchImpl: typeof fetch = fetch, timeoutMs = 3000): Promise<boolean> {
    try {
        const response = await fetchImpl(`${apiUrl.replace(/\/$/, "")}/health`, { signal: AbortSignal.timeout(timeoutMs) });
        return response.ok;
    } catch {
        return false;
    }
}
