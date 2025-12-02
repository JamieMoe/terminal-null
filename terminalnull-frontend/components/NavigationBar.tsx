"use client";

import { useMetaMask } from "@/hooks/metamask/useMetaMaskProvider";
import Link from "next/link";

export function NavigationBar() {
  const { isConnected, accounts, chainId, connect } = useMetaMask();

  const getStatusColor = () => {
    if (!isConnected) return "bg-terminal-red";
    return "bg-terminal-green";
  };

  const getStatusText = () => {
    if (!isConnected) return "DISCONNECTED";
    if (accounts && accounts.length > 0) return "CONNECTED";
    return "CONNECTING...";
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <nav className="sticky top-0 z-50 bg-terminal-dark-gray border-b border-terminal-green px-4 py-3">
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        <Link href="/" className="text-terminal-green text-xl font-bold">
          TERMINAL NULL
        </Link>

        <div className="flex items-center gap-4">
          <Link href="/history" className="text-terminal-cyan text-sm hover:text-terminal-green transition-colors">
            HISTORY
          </Link>
          
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${getStatusColor()}`}></div>
            <span className="text-terminal-green text-sm">{getStatusText()}</span>
          </div>

          {isConnected && accounts && accounts.length > 0 && (
            <div className="text-terminal-cyan text-sm">
              {formatAddress(accounts[0])}
            </div>
          )}

          {chainId && (
            <div className="text-terminal-yellow text-sm">
              NETWORK: {chainId === 31337 ? "Localhost" : chainId === 11155111 ? "Sepolia" : `Chain ${chainId}`}
            </div>
          )}

          {!isConnected && (
            <button
              onClick={connect}
              className="px-4 py-2 border border-terminal-green text-terminal-green hover:bg-terminal-green hover:text-terminal-black transition-colors text-sm"
            >
              CONNECT
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}

