import { PayeeGuardClient, createChain, erc20Abi, type Deployment } from "@vouch/payee-guard";
import { createPublicClient, createWalletClient, http, type Hex, type PublicClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { Config } from "../config.js";

export interface TokenInfo {
    address: `0x${string}`;
    symbol: string;
    decimals: number;
}

export interface ChainContext {
    publicClient: PublicClient;
    client: PayeeGuardClient;
    agentAddress: `0x${string}`;
    token: TokenInfo;
}

export async function readTokenInfo(publicClient: PublicClient, address: `0x${string}`): Promise<TokenInfo> {
    const [symbol, decimals] = await Promise.all([
        publicClient.readContract({ address, abi: erc20Abi, functionName: "symbol" }).catch(() => "tUSD8"),
        publicClient.readContract({ address, abi: erc20Abi, functionName: "decimals" }),
    ]);
    return { address, symbol: String(symbol), decimals: Number(decimals) };
}

export async function connect(
    config: Pick<Config, "RPC_URL" | "AGENT_KEY" | "CHAIN_NAME" | "CURRENCY_SYMBOL" | "EXPLORER_URL">,
    deployment: Deployment,
): Promise<ChainContext> {
    const chain = createChain({
        id: deployment.chainId,
        name: config.CHAIN_NAME,
        rpcUrl: config.RPC_URL,
        ...(config.EXPLORER_URL ? { explorerUrl: config.EXPLORER_URL } : {}),
        currencySymbol: config.CURRENCY_SYMBOL,
    });
    const transport = http(config.RPC_URL, { retryCount: 2, timeout: 20_000 });
    const publicClient = createPublicClient({ chain, transport });
    const remoteChainId = await publicClient.getChainId();
    if (remoteChainId !== deployment.chainId) {
        throw new Error(`the RPC reports chain ${remoteChainId} but the deployment is for chain ${deployment.chainId}`);
    }
    const account = privateKeyToAccount(config.AGENT_KEY as Hex);
    const walletClient = createWalletClient({ account, chain, transport });
    const client = new PayeeGuardClient({ publicClient, walletClient, deployment });
    const token = await readTokenInfo(publicClient, deployment.token);
    return { publicClient, client, agentAddress: account.address, token };
}
