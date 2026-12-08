import { PERMISSION_HOLD, PERMISSION_PAY, explorerTxUrl, type PayeeGuardClient, type TxResult } from "@vouch/payee-guard";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Address } from "viem";
import { errorMessage } from "../lib/format";
import {
    buildChain,
    buildOwnerClient,
    buildPublicClient,
    currentChainId,
    getProvider,
    requestAccounts,
    switchToChain,
} from "../lib/wallet";
import { useData } from "./data";
import { useToasts } from "./toasts";

interface WalletContextValue {
    address: Address | undefined;
    connecting: boolean;
    hasProvider: boolean;
    isOwner: boolean;
    wrongNetwork: boolean;
    client: PayeeGuardClient | undefined;
    connect(): Promise<void>;
    disconnect(): void;
    runTx(label: string, action: (client: PayeeGuardClient) => Promise<TxResult>, after?: () => Promise<void> | void): Promise<boolean>;
    permissions: number;
}

const WalletContext = createContext<WalletContextValue | undefined>(undefined);

export function WalletProvider({ children }: { children: ReactNode }) {
    const { config, policy, refresh } = useData();
    const { push, dismiss } = useToasts();
    const [address, setAddress] = useState<Address | undefined>(undefined);
    const [chainId, setChainId] = useState<number | undefined>(undefined);
    const [connecting, setConnecting] = useState(false);

    const provider = getProvider();

    const chain = useMemo(
        () => (config ? buildChain({ chainId: config.chainId, chainName: config.chainName, explorerUrl: config.explorerUrl }) : undefined),
        [config],
    );
    const publicClient = useMemo(() => (chain ? buildPublicClient(chain) : undefined), [chain]);

    const client = useMemo(() => {
        if (!provider || !address || !config || !chain || !publicClient) return undefined;
        return buildOwnerClient({ address, deployment: config.deployment, chain, publicClient, provider });
    }, [provider, address, config, chain, publicClient]);

    useEffect(() => {
        if (!provider?.on) return;
        const onAccounts = (accounts: string[]) => setAddress(accounts[0] ? (accounts[0] as Address) : undefined);
        const onChain = (hex: string) => setChainId(Number.parseInt(hex, 16));
        provider.on("accountsChanged", onAccounts as never);
        provider.on("chainChanged", onChain as never);
        return () => {
            provider.removeListener?.("accountsChanged", onAccounts as never);
            provider.removeListener?.("chainChanged", onChain as never);
        };
    }, [provider]);

    const connect = useCallback(async () => {
        if (!provider) {
            push({ kind: "error", title: "No wallet found", body: "Install MetaMask or another browser wallet to approve owner actions." });
            return;
        }
        if (!chain) return;
        setConnecting(true);
        try {
            const accounts = await requestAccounts(provider);
            await switchToChain(provider, chain);
            setAddress(accounts[0]);
            setChainId(await currentChainId(provider));
        } catch (error) {
            push({ kind: "error", title: "Could not connect", body: errorMessage(error) });
        } finally {
            setConnecting(false);
        }
    }, [provider, chain, push]);

    const disconnect = useCallback(() => {
        setAddress(undefined);
        setChainId(undefined);
    }, []);

    const isOwner = Boolean(address && policy && address.toLowerCase() === policy.owner.toLowerCase());
    const wrongNetwork = Boolean(address && config && chainId !== undefined && chainId !== config.chainId);

    const runTx = useCallback<WalletContextValue["runTx"]>(
        async (label, action, after) => {
            if (!client) {
                push({ kind: "error", title: "Connect the owner wallet first" });
                return false;
            }
            const pending = push({ kind: "info", title: label, body: "Confirm in your wallet, then wait for the chain.", sticky: true });
            try {
                const tx = await action(client);
                dismiss(pending);
                if (tx.status === "success") {
                    push({
                        kind: "success",
                        title: `${label} confirmed`,
                        body: "Recorded on chain.",
                        href: config?.explorerUrl ? explorerTxUrl(config.explorerUrl, tx.hash) : undefined,
                    });
                    await after?.();
                    await refresh();
                    return true;
                }
                push({ kind: "error", title: `${label} reverted`, body: "The chain rejected the transaction." });
                return false;
            } catch (error) {
                dismiss(pending);
                push({ kind: "error", title: `${label} failed`, body: errorMessage(error) });
                return false;
            }
        },
        [client, push, dismiss, config, refresh],
    );

    const value = useMemo<WalletContextValue>(
        () => ({
            address,
            connecting,
            hasProvider: Boolean(provider),
            isOwner,
            wrongNetwork,
            client,
            connect,
            disconnect,
            runTx,
            permissions: PERMISSION_PAY | PERMISSION_HOLD,
        }),
        [address, connecting, provider, isOwner, wrongNetwork, client, connect, disconnect, runTx],
    );

    return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
    const context = useContext(WalletContext);
    if (!context) throw new Error("useWallet must be used inside WalletProvider");
    return context;
}
