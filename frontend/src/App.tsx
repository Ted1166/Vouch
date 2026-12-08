import { useCallback, useEffect, useState } from "react";
import { Boot } from "./components/Boot";
import { TopBar, pages, type PageId } from "./components/TopBar";
import { Toasts } from "./components/Toasts";
import type { Api } from "./lib/api";
import { InvoicesPage } from "./pages/Invoices";
import { PayeesPage } from "./pages/Payees";
import { PolicyPage } from "./pages/Policy";
import { RadioPage } from "./pages/Radio";
import { ReceiptsPage } from "./pages/Receipts";
import { DataProvider, useData } from "./state/data";
import { ToastProvider } from "./state/toasts";
import { WalletProvider, useWallet } from "./state/wallet";

interface Route {
  page: PageId;
  param: number | undefined;
}

export function parseRoute(hash: string): Route {
  const [segment = "", rest] = hash.replace(/^#\/?/, "").split("/");
  const page = pages.find((item) => item.id === segment)?.id ?? "radio";
  const param = rest !== undefined && /^\d+$/.test(rest) ? Number(rest) : undefined;
  return { page, param };
}

function useRoute(): [Route, (hash: string) => void] {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const go = useCallback((hash: string) => {
    window.location.hash = hash;
  }, []);
  return [route, go];
}

function Shell() {
  const { ready, apiError, api, config, policy } = useData();
  const wallet = useWallet();
  const [route, go] = useRoute();
  const [minTime, setMinTime] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setMinTime(true), 1100);
    return () => clearTimeout(id);
  }, []);

  const booted = ready && minTime;

  return (
    <>
      {!booted ? <Boot ready={ready} /> : null}
      <div className="app" aria-hidden={!booted}>
        <TopBar page={route.page} onNavigate={(page) => go(page)} />
        {apiError ? (
          <div className="banner banner-bad" role="alert">
            <strong>Cannot reach the Vouch agent.</strong> It should be running at {api.baseUrl}. Start it with <code>npm start</code> in the agent folder.
          </div>
        ) : null}
        {wallet.address && wallet.wrongNetwork && config ? (
          <div className="banner banner-warn" role="alert">
            Your wallet is on a different network. Switch to {config.chainName} to take owner actions.
          </div>
        ) : null}
        {wallet.address && policy && !wallet.isOwner && !wallet.wrongNetwork ? (
          <div className="banner banner-warn">This wallet is not the owner of the guard, so it can look but not change anything.</div>
        ) : null}
        <main>
          {route.page === "radio" ? <RadioPage onOpenInvoice={(id) => go(`invoices/${id}`)} /> : null}
          {route.page === "invoices" ? (
            <InvoicesPage selectedId={route.param} onSelect={(id) => go(id === undefined ? "invoices" : `invoices/${id}`)} />
          ) : null}
          {route.page === "payees" ? <PayeesPage /> : null}
          {route.page === "policy" ? <PolicyPage /> : null}
          {route.page === "receipts" ? <ReceiptsPage /> : null}
        </main>
        <footer className="footer">
          <span className="mono-label muted">VOUCH // THE CONTRACT DECIDES, THE MODEL ONLY READS</span>
        </footer>
        <Toasts />
      </div>
    </>
  );
}

export default function App({ api }: { api?: Api }) {
  return (
    <ToastProvider>
      <DataProvider {...(api ? { api } : {})}>
        <WalletProvider>
          <Shell />
        </WalletProvider>
      </DataProvider>
    </ToastProvider>
  );
}
