"use client";

import { useState, useEffect } from "react";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { GameHistoryStorage, GameHistoryRecord } from "@/utils/gameHistoryStorage";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { FhevmInstance } from "@/fhevm/fhevmTypes";
import Link from "next/link";

export default function HistoryPage() {
  const {
    provider,
    chainId,
    isConnected,
    ethersSigner,
    initialMockChains,
  } = useMetaMaskEthersSigner();
  const { storage: fhevmDecryptionSignatureStorage } = useInMemoryStorage();
  const { instance: fhevmInstance } = useFhevm({
    provider,
    chainId,
    initialMockChains,
    enabled: isConnected,
  });

  const [records, setRecords] = useState<GameHistoryRecord[]>([]);
  const [decryptingRecordId, setDecryptingRecordId] = useState<string | null>(null);
  const [decryptedData, setDecryptedData] = useState<Record<string, { correct?: number; misplaced?: number }>>({});

  useEffect(() => {
    const loadedRecords = GameHistoryStorage.getAllRecords();
    setRecords(loadedRecords);
  }, []);

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  const formatDuration = (startTime: number, endTime: number) => {
    const seconds = Math.floor((endTime - startTime) / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    if (minutes > 0) {
      return `${minutes}m ${remainingSeconds}s`;
    }
    return `${remainingSeconds}s`;
  };

  const decryptGuessResult = async (
    record: GameHistoryRecord,
    guessIndex: number,
    instance: FhevmInstance
  ) => {
    if (!ethersSigner || !instance) {
      return;
    }

    const guessEntry = record.guessHistory[guessIndex];
    if (!guessEntry.correctHandle || !guessEntry.misplacedHandle) {
      return;
    }

    const key = `${record.id}-${guessIndex}`;
    if (decryptedData[key]) {
      return; // Already decrypted
    }

    setDecryptingRecordId(key);

    try {
      const sig = await FhevmDecryptionSignature.loadOrSign(
        instance,
        [record.contractAddress as `0x${string}`],
        ethersSigner,
        fhevmDecryptionSignatureStorage
      );

      if (!sig) {
        console.error("Unable to build decryption signature");
        return;
      }

      const decrypted = await instance.userDecrypt(
        [
          { handle: guessEntry.correctHandle, contractAddress: record.contractAddress as `0x${string}` },
          { handle: guessEntry.misplacedHandle, contractAddress: record.contractAddress as `0x${string}` },
        ],
        sig.privateKey,
        sig.publicKey,
        sig.signature,
        sig.contractAddresses,
        sig.userAddress,
        sig.startTimestamp,
        sig.durationDays
      );

      const correctValue = decrypted[guessEntry.correctHandle! as keyof typeof decrypted];
      const misplacedValue = decrypted[guessEntry.misplacedHandle! as keyof typeof decrypted];
      
      setDecryptedData((prev) => ({
        ...prev,
        [key]: {
          correct: Number(correctValue),
          misplaced: Number(misplacedValue),
        },
      }));
    } catch (error: any) {
      console.error("Decryption failed:", error);
      alert(`Decryption failed: ${error.message}`);
    } finally {
      setDecryptingRecordId(null);
    }
  };

  const deleteRecord = (id: string) => {
    if (confirm("Are you sure you want to delete this record?")) {
      GameHistoryStorage.deleteRecord(id);
      setRecords(GameHistoryStorage.getAllRecords());
    }
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-terminal-black text-terminal-green p-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-terminal-yellow text-center py-8">
            Please connect your wallet to view game history.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-terminal-black text-terminal-green p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <Link href="/game" className="text-terminal-cyan hover:text-terminal-green transition-colors">
            ← BACK TO GAME
          </Link>
          <h1 className="text-terminal-green text-4xl font-bold mt-4 mb-2">
            GAME HISTORY
          </h1>
          <div className="h-px bg-terminal-green mb-4"></div>
          <div className="text-terminal-yellow text-sm">
            {records.length} record{records.length !== 1 ? "s" : ""} found
          </div>
        </div>

        {records.length === 0 ? (
          <div className="text-terminal-yellow text-center py-16">
            No game history found. Complete a level to see your records here.
          </div>
        ) : (
          <div className="space-y-4">
            {records.map((record) => (
              <div
                key={record.id}
                className="border border-terminal-green p-6 bg-terminal-dark-gray"
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="text-terminal-green text-xl font-bold mb-2">
                      LEVEL {record.levelId.toString().padStart(2, "0")}: {record.levelName}
                    </div>
                    <div className="text-terminal-cyan text-sm space-y-1">
                      <div>Player: {record.playerAddress.slice(0, 6)}...{record.playerAddress.slice(-4)}</div>
                      <div>Date: {formatDate(record.endTime)}</div>
                      <div>Duration: {formatDuration(record.startTime, record.endTime)}</div>
                      <div>
                        Status:{" "}
                        <span className={record.completed ? "text-terminal-green" : "text-terminal-red"}>
                          {record.completed ? "COMPLETED" : "FAILED"}
                        </span>
                      </div>
                      <div>
                        Attempts: {record.attemptsUsed}/{record.maxAttempts}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => deleteRecord(record.id)}
                    className="text-terminal-red hover:text-terminal-yellow transition-colors text-sm"
                  >
                    DELETE
                  </button>
                </div>

                <div className="mt-4">
                  <div className="text-terminal-yellow text-sm mb-2">GUESS HISTORY:</div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {record.guessHistory.map((guess, index) => {
                      const key = `${record.id}-${index}`;
                      const decrypted = decryptedData[key];
                      const isDecrypting = decryptingRecordId === key;
                      const hasHandles = guess.correctHandle && guess.misplacedHandle;

                      return (
                        <div key={index} className="border border-terminal-green p-3 bg-terminal-black">
                          <div className="text-terminal-cyan">
                            #{index + 1}: [{guess.guess.join(", ")}]
                          </div>
                          {decrypted ? (
                            <div className="text-terminal-green ml-4 mt-1">
                              Result: {decrypted.correct} Correct, {decrypted.misplaced} Misplaced
                            </div>
                          ) : hasHandles && fhevmInstance && ethersSigner ? (
                            <button
                              onClick={() => decryptGuessResult(record, index, fhevmInstance)}
                              disabled={isDecrypting}
                              className="ml-4 mt-1 text-terminal-yellow hover:text-terminal-green disabled:opacity-50 text-sm"
                            >
                              {isDecrypting ? "DECRYPTING..." : "[DECRYPT RESULT]"}
                            </button>
                          ) : (
                            <div className="text-terminal-yellow ml-4 mt-1 text-sm">
                              No decryption data available
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

