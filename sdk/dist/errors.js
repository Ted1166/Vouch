import { decodeErrorResult, parseAbi } from "viem";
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
].filter((item) => item.type === "error");
export class VouchError extends Error {
    errorName;
    args;
    raw;
    constructor(errorName, args, raw, cause) {
        super(args.length > 0 ? `${errorName}(${args.map(String).join(", ")})` : errorName, { cause });
        this.name = "VouchError";
        this.errorName = errorName;
        this.args = args;
        this.raw = raw;
    }
}
function extractRaw(error) {
    let current = error;
    for (let depth = 0; depth < 10 && current; depth++) {
        const node = current;
        if (typeof node.raw === "string" && node.raw.startsWith("0x"))
            return node.raw;
        if (typeof node.data === "string" && node.data.startsWith("0x"))
            return node.data;
        const nested = node.data;
        if (nested && typeof nested.data === "string" && nested.data.startsWith("0x")) {
            return nested.data;
        }
        current = node.cause;
    }
    return undefined;
}
export function decodeRevert(error) {
    const raw = extractRaw(error);
    if (!raw || raw.length < 10)
        return undefined;
    try {
        const decoded = decodeErrorResult({ abi: errorAbi, data: raw });
        return new VouchError(decoded.errorName, decoded.args ?? [], raw, error);
    }
    catch {
        return undefined;
    }
}
export function toVouchError(error) {
    if (error instanceof VouchError)
        return error;
    return decodeRevert(error) ?? error;
}
