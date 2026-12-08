import { decodeErrorResult, parseAbi, type Abi, type Hex } from "viem";
import { payeeGuardAbi } from "./abi/PayeeGuard.js";
import { sessionKeyModuleAbi } from "./abi/SessionKeyModule.js";
import { receiptRegistryAbi } from "./abi/ReceiptRegistry.js";
import { payeeIdentityAdapterAbi } from "./abi/PayeeIdentityAdapter.js";

const libraryErrors = parseAbi(["error TokenCallFailed()"]);

const errorAbi = [
    ...payeeGuardAbi,
    ...sessionKeyModuleAbi,
    ...receiptRegistryAbi,
    ...payeeIdentityAdapterAbi,
    ...libraryErrors,
].filter((item) => item.type === "error") as unknown as Abi;

export class VouchError extends Error {
    readonly errorName: string;
    readonly args: readonly unknown[];
    readonly raw?: Hex;

    constructor(errorName: string, args: readonly unknown[], raw?: Hex, cause?: unknown) {
        super(args.length > 0 ? `${errorName}(${args.map(String).join(", ")})` : errorName, { cause });
        this.name = "VouchError";
        this.errorName = errorName;
        this.args = args;
        this.raw = raw;
    }
}

function extractRaw(error: unknown): Hex | undefined {
    let current: unknown = error;
    for (let depth = 0; depth < 10 && current; depth++) {
        const node = current as Record<string, unknown>;
        if (typeof node.raw === "string" && node.raw.startsWith("0x")) return node.raw as Hex;
        if (typeof node.data === "string" && node.data.startsWith("0x")) return node.data as Hex;
        const nested = node.data as Record<string, unknown> | undefined;
        if (nested && typeof nested.data === "string" && nested.data.startsWith("0x")) {
            return nested.data as Hex;
        }
        current = node.cause;
    }
    return undefined;
}

export function decodeRevert(error: unknown): VouchError | undefined {
    const raw = extractRaw(error);
    if (!raw || raw.length < 10) return undefined;
    try {
        const decoded = decodeErrorResult({ abi: errorAbi, data: raw });
        return new VouchError(decoded.errorName, decoded.args ?? [], raw, error);
    } catch {
        return undefined;
    }
}

export function toVouchError(error: unknown): unknown {
    if (error instanceof VouchError) return error;
    return decodeRevert(error) ?? error;
}
