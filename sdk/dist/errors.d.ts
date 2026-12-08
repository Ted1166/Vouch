import { type Hex } from "viem";
export declare class VouchError extends Error {
    readonly errorName: string;
    readonly args: readonly unknown[];
    readonly raw?: Hex;
    constructor(errorName: string, args: readonly unknown[], raw?: Hex, cause?: unknown);
}
export declare function decodeRevert(error: unknown): VouchError | undefined;
export declare function toVouchError(error: unknown): unknown;
