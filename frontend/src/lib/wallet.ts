import { PayeeGuardClient, createChain, type Deployment } from "@vouch/payee-guard";
import { createPublicClient, createWalletClient, custom, http, type Address, type Chain, type PublicClient } from "viem";

export interface Eip1193Provider {
    request(args: { method: string; params?: unknown[] | object }): Promise<unknown>;
    on?(event: string, handler: (...args: never[]) => void): void;
    removeListener?(event: string, handler: (...args: never[]) => void): void;
}

declare global {
    interface Window {
        ethereum?: Eip1193Provider;
    }
}

export const RPC_URL: string = import.meta.env.VITE_RPC_URL ?? "https://rpc-test.qday.info";

export function getProvider(): Eip1193Provider | undefined {
    return typeof window === "undefined" ? undefined : window.ethereum;
}

export function buildChain(config: { chainId: number; chainName: string; explorerUrl: string | null }): Chain {
    return createChain({
        id: config.chainId,
        name: config.chainName,
        rpcUrl: RPC_URL,
        ...(config.explorerUrl ? { explorerUrl: config.explorerUrl } : {}),
        currencySymbol: "tQDAY",
    }) as unknown as Chain;
}

export function buildPublicClient(chain: Chain): PublicClient {
    return createPublicClient({ chain, transport: http(RPC_URL) });
}

export async function requestAccounts(provider: Eip1193Provider): Promise<Address[]> {
    const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
    return accounts as Address[];
}

export async function currentChainId(provider: Eip1193Provider): Promise<number> {
    const hex = (await provider.request({ method: "eth_chainId" })) as string;
    return Number.parseInt(hex, 16);
}

export async function switchToChain(provider: Eip1193Provider, chain: Chain): Promise<void> {
    const chainId = `0x${chain.id.toString(16)}`;
    try {
        await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
    } catch (error) {
        const code = (error as { code?: number }).code;
        const message = (error as { message?: string }).message ?? "";
        if (code === 4902 || /unrecognized chain|not added/i.test(message)) {
            await provider.request({
                method: "wallet_addEthereumChain",
                params: [
                    {
                        chainId,
                        chainName: chain.name,
                        nativeCurrency: chain.nativeCurrency,
                        rpcUrls: [...chain.rpcUrls.default.http],
                        blockExplorerUrls: chain.blockExplorers ? [chain.blockExplorers.default.url] : undefined,
                    },
                ],
            });
            return;
        }
        throw error;
    }
}

export function buildOwnerClient(args: {
    address: Address;
    deployment: Deployment;
    chain: Chain;
    publicClient: PublicClient;
    provider: Eip1193Provider;
}): PayeeGuardClient {
    const walletClient = createWalletClient({
        account: args.address,
        chain: args.chain,
        transport: custom(args.provider as Parameters<typeof custom>[0]),
    });
    return new PayeeGuardClient({
        publicClient: args.publicClient as never,
        walletClient: walletClient as never,
        deployment: args.deployment,
    });
}
