"use client";

import { useState, useEffect } from "react";
import { useMetaMask } from "@/hooks/metamask/useMetaMaskProvider";
import { useRouter } from "next/navigation";

export function BootSequence() {
  const { isConnected, connect, chainId } = useMetaMask();
  const router = useRouter();
  const [bootLines, setBootLines] = useState<string[]>([]);
  const [showButton, setShowButton] = useState(false);

  useEffect(() => {
    const lines = [
      "INITIALIZING TERMINAL NULL v1.0...",
      "LOADING ENCRYPTION MODULE...",
      "CONNECTING TO BLOCKCHAIN...",
      "READY",
    ];

    let currentIndex = 0;
    const interval = setInterval(() => {
      if (currentIndex < lines.length) {
        setBootLines((prev) => [...prev, lines[currentIndex]]);
        currentIndex++;
      } else {
        clearInterval(interval);
        setShowButton(true);
      }
    }, 800);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (isConnected) {
      router.push("/game");
    }
  }, [isConnected, router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-8">
      <div className="w-full max-w-2xl">
        <div className="mb-8">
          <h1 className="text-terminal-green text-4xl font-bold mb-4 text-center">
            TERMINAL NULL
          </h1>
          <div className="h-px bg-terminal-green mb-4"></div>
        </div>

        <div className="bg-terminal-black border border-terminal-green p-6 font-mono">
          {bootLines.map((line, index) => (
            <div key={index} className="text-terminal-green mb-2">
              {line}
            </div>
          ))}
          {showButton && (
            <div className="mt-6">
              {!isConnected ? (
                <button
                  onClick={connect}
                  className="px-6 py-3 bg-terminal-black border-2 border-terminal-green text-terminal-green hover:bg-terminal-green hover:text-terminal-black transition-colors font-mono"
                >
                  INITIALIZE CONNECTION
                </button>
              ) : (
                <div className="text-terminal-cyan">
                  CONNECTION ESTABLISHED
                  <br />
                  <span className="text-terminal-green">
                    Chain ID: {chainId}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

