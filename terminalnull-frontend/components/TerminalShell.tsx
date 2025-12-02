"use client";

import { useState, useEffect } from "react";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useTerminalNull } from "@/hooks/useTerminalNull";

interface TerminalShellProps {
  levelId: number;
}

const LEVEL_CONFIG: Record<number, { codeLength: number; name: string }> = {
  1: { codeLength: 3, name: "Firewall Alpha" },
  2: { codeLength: 3, name: "Firewall Beta" },
  3: { codeLength: 3, name: "Firewall Gamma" },
  4: { codeLength: 4, name: "Core System" },
  5: { codeLength: 4, name: "Mainframe" },
  6: { codeLength: 4, name: "Data Vault" },
  7: { codeLength: 5, name: "Secure Zone" },
  8: { codeLength: 5, name: "Admin Panel" },
  9: { codeLength: 5, name: "Root Access" },
  10: { codeLength: 6, name: "Master Control" },
};

export function TerminalShell({ levelId }: TerminalShellProps) {
  const {
    provider,
    chainId,
    isConnected,
    initialMockChains,
  } = useMetaMaskEthersSigner();
  const { storage: fhevmDecryptionSignatureStorage } = useInMemoryStorage();
  const { instance: fhevmInstance } = useFhevm({
    provider,
    chainId,
    initialMockChains,
    enabled: isConnected,
  });

  const levelConfig = LEVEL_CONFIG[levelId] || { codeLength: 3, name: "Unknown" };

  const {
    isDeployed,
    canInitialize,
    canSubmitGuess,
    initializeLevel,
    submitGuess,
    gameSession,
    isInitializing,
    isSubmitting,
    message,
    guessHistory,
  } = useTerminalNull({
    instance: fhevmInstance,
    fhevmDecryptionSignatureStorage,
    levelId,
  });

  const [input, setInput] = useState<number[]>([]);
  const [needsInit, setNeedsInit] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [prevCompleted, setPrevCompleted] = useState(false);

  useEffect(() => {
    if (gameSession && !gameSession.active && !needsInit) {
      setNeedsInit(true);
    }
  }, [gameSession, needsInit]);

  // Show success modal when level is completed
  useEffect(() => {
    if (gameSession?.completed && !prevCompleted) {
      setShowSuccessModal(true);
      setPrevCompleted(true);
    } else if (!gameSession?.completed) {
      setPrevCompleted(false);
    }
  }, [gameSession?.completed, prevCompleted]);

  if (!isConnected) {
    return (
      <div className="text-terminal-yellow">
        Please connect your wallet to play.
      </div>
    );
  }

  if (isDeployed === false) {
    return (
      <div className="text-terminal-red">
        TerminalNull contract not deployed on this network.
      </div>
    );
  }

  if (needsInit && canInitialize) {
    const secretCode = Array.from({ length: levelConfig.codeLength }, () =>
      Math.floor(Math.random() * 10)
    );
    return (
      <div className="bg-terminal-black border border-terminal-green p-6 font-mono">
        <div className="text-terminal-yellow mb-4">
          Level not initialized. Initializing with random code...
        </div>
        <button
          onClick={() => {
            initializeLevel(levelConfig.codeLength, secretCode);
            setNeedsInit(false);
          }}
          disabled={isInitializing}
          className="px-4 py-2 border border-terminal-green text-terminal-green hover:bg-terminal-green hover:text-terminal-black disabled:opacity-50"
        >
          {isInitializing ? "INITIALIZING..." : "INITIALIZE LEVEL"}
        </button>
      </div>
    );
  }

  const attemptsLeft = gameSession?.attemptsLeft ?? 0;
  const maxAttempts = 10;

  return (
    <div className="bg-terminal-black border border-terminal-green p-6 font-mono">
      <div className="mb-4 text-terminal-green">
        LEVEL {levelId.toString().padStart(2, "0")}: {levelConfig.name} | Attempts: {attemptsLeft}/{maxAttempts}
        {attemptsLeft < 3 && (
          <span className="text-terminal-red ml-2">⚠️ WARNING</span>
        )}
      </div>

      {message && (
        <div className="mb-4 text-terminal-yellow text-sm">{message}</div>
      )}

      <div className="mb-4 h-64 overflow-y-auto border border-terminal-green p-4 bg-terminal-black">
        {guessHistory.length === 0 ? (
          <div className="text-terminal-cyan">
            &gt; Ready to inject code...
          </div>
        ) : (
          guessHistory.map((entry, index) => (
            <div key={index} className="mb-2">
              <div className="text-terminal-cyan">
                &gt; inject_code [{entry.guess.join(", ")}]
              </div>
              {entry.result ? (
                <div className="text-terminal-green ml-4">
                  Result: {entry.result.correct} Correct, {entry.result.misplaced} Misplaced
                </div>
              ) : (
                <div className="text-terminal-yellow ml-4">Processing...</div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50">
          <div className="bg-terminal-black border-2 border-terminal-green p-8 max-w-md w-full mx-4">
            <div className="text-center">
              <div className="text-terminal-green text-4xl font-bold mb-4">
                🎉 ACCESS GRANTED! 🎉
              </div>
              <div className="text-terminal-cyan text-2xl mb-4">
                Firewall Breached
              </div>
              <div className="text-terminal-yellow text-lg mb-6">
                Congratulations! You've successfully cracked the code!
              </div>
              <div className="text-terminal-green text-sm mb-6">
                Level {levelId.toString().padStart(2, "0")}: {levelConfig.name}
              </div>
              <button
                onClick={() => setShowSuccessModal(false)}
                className="px-6 py-3 border-2 border-terminal-green text-terminal-green hover:bg-terminal-green hover:text-terminal-black transition-colors font-bold"
              >
                CONTINUE
              </button>
            </div>
          </div>
        </div>
      )}

      {gameSession?.completed ? (
        <div className="text-terminal-green text-2xl text-center py-8">
          ACCESS GRANTED!
          <br />
          <span className="text-terminal-cyan text-lg">Firewall Breached</span>
        </div>
      ) : attemptsLeft === 0 ? (
        <div className="text-terminal-red text-2xl text-center py-8">
          ACCESS DENIED!
          <br />
          <span className="text-terminal-yellow text-lg">Firewall Active</span>
        </div>
      ) : (
        <div className="mb-4">
          <div className="text-terminal-green mb-2">
            &gt; inject_code [
            {input.length > 0
              ? input.join(", ")
              : "_".repeat(levelConfig.codeLength).split("").join(", ")}
            ]
          </div>
          <div className="grid grid-cols-5 gap-2 mb-4">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button
                key={num}
                onClick={() => {
                  if (input.length < levelConfig.codeLength && canSubmitGuess && !gameSession?.completed) {
                    setInput([...input, num]);
                  }
                }}
                disabled={!canSubmitGuess || gameSession?.completed}
                className="border border-terminal-green text-terminal-green hover:bg-terminal-green hover:text-terminal-black p-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {num}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setInput([])}
              className="px-4 py-2 border border-terminal-yellow text-terminal-yellow hover:bg-terminal-yellow hover:text-terminal-black transition-colors"
            >
              CLEAR
            </button>
            <button
              onClick={() => {
                if (input.length === levelConfig.codeLength && canSubmitGuess && !gameSession?.completed) {
                  submitGuess([...input]);
                  setInput([]);
                }
              }}
              disabled={
                input.length !== levelConfig.codeLength ||
                !canSubmitGuess ||
                isSubmitting ||
                gameSession?.completed
              }
              className="px-4 py-2 border border-terminal-green text-terminal-green hover:bg-terminal-green hover:text-terminal-black disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting ? "PROCESSING..." : "SUBMIT"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


