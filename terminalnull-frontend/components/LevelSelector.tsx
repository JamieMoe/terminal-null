"use client";

import { useRouter } from "next/navigation";
import { useMetaMask } from "@/hooks/metamask/useMetaMaskProvider";

const LEVELS = [
  { id: 1, name: "Firewall Alpha", difficulty: "EASY", codeLength: 3 },
  { id: 2, name: "Firewall Beta", difficulty: "EASY", codeLength: 3 },
  { id: 3, name: "Firewall Gamma", difficulty: "EASY", codeLength: 3 },
  { id: 4, name: "Core System", difficulty: "MEDIUM", codeLength: 4 },
  { id: 5, name: "Mainframe", difficulty: "MEDIUM", codeLength: 4 },
  { id: 6, name: "Data Vault", difficulty: "MEDIUM", codeLength: 4 },
  { id: 7, name: "Secure Zone", difficulty: "HARD", codeLength: 5 },
  { id: 8, name: "Admin Panel", difficulty: "HARD", codeLength: 5 },
  { id: 9, name: "Root Access", difficulty: "HARD", codeLength: 5 },
  { id: 10, name: "Master Control", difficulty: "EXPERT", codeLength: 6 },
];

export function LevelSelector() {
  const router = useRouter();
  const { isConnected } = useMetaMask();

  if (!isConnected) {
    return (
      <div className="text-center text-terminal-yellow">
        Please connect your wallet to start playing.
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-terminal-green text-3xl mb-8 text-center">
        SELECT TARGET
      </h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {LEVELS.map((level) => (
          <div
            key={level.id}
            onClick={() => router.push(`/game/${level.id}`)}
            className="border border-terminal-green p-6 cursor-pointer hover:bg-terminal-dark-gray transition-colors"
          >
            <div className="text-terminal-green text-xl mb-2">
              LEVEL {level.id.toString().padStart(2, "0")}
            </div>
            <div className="text-terminal-cyan mb-2">{level.name}</div>
            <div className="text-terminal-yellow text-sm mb-2">
              {level.difficulty} - {level.codeLength} DIGITS
            </div>
            <div className="text-terminal-green text-sm">🆕 NEW</div>
          </div>
        ))}
      </div>
    </div>
  );
}

