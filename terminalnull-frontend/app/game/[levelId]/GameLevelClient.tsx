"use client";

import { useRouter } from "next/navigation";
import { TerminalShell } from "@/components/TerminalShell";

export function GameLevelClient({ levelId }: { levelId: number }) {
  const router = useRouter();

  return (
    <>
      <button
        onClick={() => router.push("/game")}
        className="mb-4 text-terminal-cyan hover:text-terminal-green"
      >
        ← BACK TO LEVELS
      </button>
      <TerminalShell levelId={levelId} />
    </>
  );
}

