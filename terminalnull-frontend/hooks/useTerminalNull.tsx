"use client";

import { ethers } from "ethers";
import {
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";
import { TerminalNullAddresses } from "@/abi/TerminalNullAddresses";
import { TerminalNullABI } from "@/abi/TerminalNullABI";
import { useFhevm } from "@/fhevm/useFhevm";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { GameHistoryStorage, GameHistoryRecord } from "@/utils/gameHistoryStorage";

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

type TerminalNullInfoType = {
  abi: typeof TerminalNullABI.abi;
  address?: `0x${string}`;
  chainId?: number;
  chainName?: string;
};

function getTerminalNullByChainId(
  chainId: number | undefined
): TerminalNullInfoType {
  if (!chainId) {
    return { abi: TerminalNullABI.abi };
  }

  const entry =
    TerminalNullAddresses[chainId.toString() as keyof typeof TerminalNullAddresses];

  if (!("address" in entry) || entry.address === ethers.ZeroAddress) {
    return { abi: TerminalNullABI.abi, chainId };
  }

  return {
    address: entry?.address as `0x${string}` | undefined,
    chainId: entry?.chainId ?? chainId,
    chainName: entry?.chainName,
    abi: TerminalNullABI.abi,
  };
}

export type GuessResult = {
  correct: number;
  misplaced: number;
};

function asNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string") return Number(value);
  // Ethers v6 sometimes returns BigNumber-like objects in some contexts; fall back cautiously
  if (value && typeof value === "object" && "toString" in value) {
    return Number((value as { toString: () => string }).toString());
  }
  return Number(value);
}

export const useTerminalNull = (parameters: {
  instance: FhevmInstance | undefined;
  fhevmDecryptionSignatureStorage: GenericStringStorage;
  levelId: number;
}) => {
  const { instance, fhevmDecryptionSignatureStorage, levelId } = parameters;
  const {
    provider,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  } = useMetaMaskEthersSigner();

  const [gameSession, setGameSession] = useState<{
    attemptsLeft: number;
    completed: boolean;
    active: boolean;
  } | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [isCompleted, setIsCompleted] = useState(false);
  const [guessHistory, setGuessHistory] = useState<
    Array<{ guess: number[]; result: GuessResult | null; correctHandle?: string; misplacedHandle?: string }>
  >([]);
  const [gameStartTime, setGameStartTime] = useState<number | null>(null);

  const terminalNullRef = useRef<TerminalNullInfoType | undefined>(undefined);
  const isCompletedRef = useRef<boolean>(false);
  const guessHistoryRef = useRef(guessHistory);
  const gameStartTimeRef = useRef<number | null>(gameStartTime);

  useEffect(() => {
    guessHistoryRef.current = guessHistory;
  }, [guessHistory]);

  useEffect(() => {
    gameStartTimeRef.current = gameStartTime;
  }, [gameStartTime]);

  const terminalNull = useMemo(() => {
    const c = getTerminalNullByChainId(chainId);
    terminalNullRef.current = c;
    if (!c.address) {
      setMessage(`TerminalNull deployment not found for chainId=${chainId}.`);
    }
    return c;
  }, [chainId]);

  const isDeployed = useMemo(() => {
    if (!terminalNull) {
      return undefined;
    }
    return (
      Boolean(terminalNull.address) &&
      terminalNull.address !== ethers.ZeroAddress
    );
  }, [terminalNull]);

  const canInitialize = useMemo(() => {
    return (
      terminalNull.address &&
      instance &&
      ethersSigner &&
      !isInitializing &&
      !gameSession?.active
    );
  }, [
    terminalNull.address,
    instance,
    ethersSigner,
    isInitializing,
    gameSession?.active,
  ]);

  const canSubmitGuess = useMemo(() => {
    return (
      terminalNull.address &&
      instance &&
      ethersSigner &&
      !isSubmitting &&
      gameSession?.active &&
      !gameSession?.completed &&
      !isCompleted &&
      gameSession?.attemptsLeft > 0
    );
  }, [
    terminalNull.address,
    instance,
    ethersSigner,
    isSubmitting,
    gameSession,
    isCompleted,
  ]);

  const initializeLevel = useCallback(
    async (codeLength: number, secretCode: number[]) => {
      if (isInitializing || !canInitialize) {
        return;
      }

      if (!terminalNull.address || !instance || !ethersSigner) {
        return;
      }

      const thisChainId = chainId;
      const thisTerminalNullAddress = terminalNull.address;
      const thisEthersSigner = ethersSigner;

      setIsInitializing(true);
      setMessage("Initializing level...");

      const run = async () => {
        const isStale = () =>
          thisTerminalNullAddress !== terminalNullRef.current?.address ||
          !sameChain.current(thisChainId) ||
          !sameSigner.current(thisEthersSigner);

        try {
          const input = instance.createEncryptedInput(
            thisTerminalNullAddress,
            thisEthersSigner.address
          );

          for (let i = 0; i < codeLength; i++) {
            input.add8(secretCode[i]);
          }

          const enc = await input.encrypt();

          if (isStale()) {
            setMessage("Ignore initialization");
            return;
          }

          setMessage("Calling initializeLevel...");

          const contract = new ethers.Contract(
            thisTerminalNullAddress,
            terminalNull.abi,
            thisEthersSigner
          );

          const tx = await contract.initializeLevel(
            levelId,
            codeLength,
            10,
            true,
            enc.handles,
            enc.inputProof
          );

          setMessage(`Waiting for tx: ${tx.hash}...`);

          const receipt = await tx.wait();

          setMessage(`Level initialized! status=${receipt?.status}`);

          if (isStale()) {
            setMessage("Ignore initialization");
            return;
          }

          const session = await contract.getGameSession(
            thisEthersSigner.address,
            levelId
          );

          setGameSession({
            attemptsLeft: session.attemptsLeft,
            completed: session.completed,
            active: session.active,
          });
          
          // Reset completion ref and state for new level
          isCompletedRef.current = false;
          setIsCompleted(false);
          
          // Reset game start time and guess history for new level
          setGameStartTime(Date.now());
          setGuessHistory([]);
        } catch (e) {
          setMessage(`Initialization failed: ${e}`);
        } finally {
          setIsInitializing(false);
        }
      };

      run();
    },
    [
      canInitialize,
      terminalNull.address,
      terminalNull.abi,
      instance,
      ethersSigner,
      chainId,
      levelId,
      sameChain,
      sameSigner,
    ]
  );

  const submitGuess = useCallback(
    async (guess: number[]) => {
      if (isSubmitting || !canSubmitGuess) {
        return;
      }
      
      // Double-check: prevent submission if already completed
      if (gameSession?.completed || isCompletedRef.current || isCompleted) {
        setMessage("Level already completed!");
        return;
      }

      if (!terminalNull.address || !instance || !ethersSigner) {
        return;
      }

      const thisChainId = chainId;
      const thisTerminalNullAddress = terminalNull.address;
      const thisEthersSigner = ethersSigner;

      setIsSubmitting(true);
      setMessage("Submitting guess...");

      const run = async () => {
        const isStale = () =>
          thisTerminalNullAddress !== terminalNullRef.current?.address ||
          !sameChain.current(thisChainId) ||
          !sameSigner.current(thisEthersSigner);

        try {
          const input = instance.createEncryptedInput(
            thisTerminalNullAddress,
            thisEthersSigner.address
          );

          for (let i = 0; i < guess.length; i++) {
            input.add8(guess[i]);
          }

          const enc = await input.encrypt();

          if (isStale()) {
            setMessage("Ignore guess submission");
            return;
          }

          setMessage("Calling submitGuess...");

          const contract = new ethers.Contract(
            thisTerminalNullAddress,
            terminalNull.abi,
            thisEthersSigner
          );

          setMessage("Calling submitGuess...");

          const tx = await contract.submitGuess(
            levelId,
            enc.handles,
            enc.inputProof
          );

          setMessage(`Waiting for tx: ${tx.hash}...`);

          const receipt = await tx.wait();

          if (isStale()) {
            setMessage("Ignore guess submission");
            return;
          }

          setMessage("Getting result from contract...");

          // Wait a bit for the authorization to be processed
          await new Promise((resolve) => setTimeout(resolve, 1000));

          const result = await contract.getLastGuessResult(
            thisEthersSigner.address,
            levelId
          );

          const correctHandle = result[0];
          const misplacedHandle = result[1];

          setMessage("Decrypting result...");

          // Ensure address format is correct (0x${string})
          const contractAddress = thisTerminalNullAddress as `0x${string}`;
          
          const sig = await FhevmDecryptionSignature.loadOrSign(
            instance,
            [contractAddress],
            thisEthersSigner,
            fhevmDecryptionSignatureStorage
          );

          if (!sig) {
            setMessage("Unable to build decryption signature");
            return;
          }

          // Verify contract address matches
          if (sig.contractAddresses[0] !== contractAddress) {
            setMessage("Contract address mismatch in decryption signature");
            return;
          }

          // Retry decryption with error handling
          let decrypted: any;
          let decryptionAttempts = 0;
          const maxDecryptionAttempts = 3;
          let currentSig = sig;
          
          while (decryptionAttempts < maxDecryptionAttempts) {
            try {
              decrypted = await instance.userDecrypt(
                [
                  { handle: correctHandle, contractAddress: contractAddress },
                  {
                    handle: misplacedHandle,
                    contractAddress: contractAddress,
                  },
                ],
                currentSig.privateKey,
                currentSig.publicKey,
                currentSig.signature,
                currentSig.contractAddresses,
                currentSig.userAddress,
                currentSig.startTimestamp,
                currentSig.durationDays
              );
              // Success, break out of retry loop
              break;
            } catch (error: any) {
              decryptionAttempts++;
              
              // If decryption fails due to authorization, wait and retry
              if (error.message?.includes("not authorized") && decryptionAttempts < maxDecryptionAttempts) {
                const waitTime = decryptionAttempts * 2000; // Exponential backoff: 2s, 4s
                setMessage(`Waiting for authorization... (attempt ${decryptionAttempts}/${maxDecryptionAttempts})`);
                await new Promise((resolve) => setTimeout(resolve, waitTime));

                // Proactively re-authorize the stored handles on-chain, then retry.
                // This makes the flow resilient to ACL propagation timing issues.
                try {
                  const authTx = await contract.authorizeLastGuessResult(levelId);
                  await authTx.wait();
                } catch (authError) {
                  // If this fails, we'll still retry userDecrypt below; surface original decrypt error if all retries fail.
                  console.warn("authorizeLastGuessResult failed", authError);
                }
                
                // Regenerate signature for retry
                const retrySig = await FhevmDecryptionSignature.loadOrSign(
                  instance,
                  [contractAddress],
                  thisEthersSigner,
                  fhevmDecryptionSignatureStorage
                );
                
                if (!retrySig) {
                  setMessage("Unable to build decryption signature for retry");
                  throw new Error("Failed to generate decryption signature");
                }
                
                // Update sig for next attempt
                currentSig = retrySig;
              } else {
                // If it's the last attempt or a different error, throw
                throw error;
              }
            }
          }
          
          if (!decrypted) {
            throw new Error("Failed to decrypt after multiple attempts");
          }

          const resultData: GuessResult = {
            correct: Number(decrypted[correctHandle]),
            misplaced: Number(decrypted[misplacedHandle]),
          };

          const nextGuessEntry = {
            guess: [...guess],
            result: resultData,
            correctHandle: correctHandle,
            misplacedHandle: misplacedHandle,
          };
          const nextGuessHistory = [...guessHistoryRef.current, nextGuessEntry];
          setGuessHistory(nextGuessHistory);

          // Get level config to check codeLength
          const config = await contract.getLevelConfig(levelId);
          const codeLength = asNumber(config.codeLength);
          const maxAttempts = asNumber(config.maxAttempts);

          // Get current session state
          let session = await contract.getGameSession(
            thisEthersSigner.address,
            levelId
          );
          const sessionAttemptsLeft = asNumber(session.attemptsLeft);
          const sessionCompleted = Boolean(session.completed);
          const sessionActive = Boolean(session.active);

          // Check if player won (correct == codeLength) and mark as completed
          if (resultData.correct === codeLength && !sessionCompleted && !isCompletedRef.current) {
            // Immediately mark as completed using ref and state (synchronous, prevents race conditions)
            isCompletedRef.current = true;
            setIsCompleted(true); // Update state to trigger canSubmitGuess recalculation
            
            // Immediately update local state to prevent further submissions
            setGameSession({
              attemptsLeft: sessionAttemptsLeft,
              completed: true, // Set to true immediately
              active: sessionActive,
            });
            
            setMessage("ACCESS GRANTED! Marking level as completed...");
            try {
              const completeTx = await contract.completeLevel(levelId);
              await completeTx.wait();
              // Refresh session after completion to get final state
              session = await contract.getGameSession(
                thisEthersSigner.address,
                levelId
              );
              setMessage("ACCESS GRANTED! Level completed!");

              const finalAttemptsLeft = asNumber(session.attemptsLeft);
              const finalCompleted = Boolean(session.completed);
              const finalActive = Boolean(session.active);
              
              // Update with final session state
              setGameSession({
                attemptsLeft: finalAttemptsLeft,
                completed: finalCompleted,
                active: finalActive,
              });
              
              // Save game history record
              if (gameStartTimeRef.current && terminalNull.address && ethersSigner) {
                const levelConfig = LEVEL_CONFIG[levelId] || { codeLength: 3, name: "Unknown" };
                const record: GameHistoryRecord = {
                  id: `${Date.now()}-${levelId}-${ethersSigner.address}`,
                  levelId,
                  levelName: levelConfig.name,
                  playerAddress: ethersSigner.address,
                  chainId: chainId || 0,
                  contractAddress: terminalNull.address,
                  completed: true,
                  attemptsUsed: maxAttempts - finalAttemptsLeft,
                  maxAttempts: maxAttempts,
                  startTime: gameStartTimeRef.current,
                  endTime: Date.now(),
                  guessHistory: nextGuessHistory.map((entry, index) => ({
                    guess: entry.guess,
                    correctHandle: entry.correctHandle,
                    misplacedHandle: entry.misplacedHandle,
                    timestamp: (gameStartTimeRef.current ?? Date.now()) + (index * 1000), // Approximate timestamp
                  })),
                };
                GameHistoryStorage.saveRecord(record);
              }
            } catch (e) {
              setMessage(`Failed to mark level as completed: ${e}`);
              // Revert local state if completion failed
              isCompletedRef.current = false;
              setIsCompleted(false);
              setGameSession({
                attemptsLeft: sessionAttemptsLeft,
                completed: false,
                active: sessionActive,
              });
            }
          } else {
            // Normal case: update session state
            setGameSession({
              attemptsLeft: sessionAttemptsLeft,
              completed: sessionCompleted,
              active: sessionActive,
            });
            
            // Save game history if failed (no attempts left)
            if (sessionAttemptsLeft === 0 && gameStartTimeRef.current && terminalNull.address && ethersSigner) {
              const levelConfig = LEVEL_CONFIG[levelId] || { codeLength: 3, name: "Unknown" };
              const record: GameHistoryRecord = {
                id: `${Date.now()}-${levelId}-${ethersSigner.address}`,
                levelId,
                levelName: levelConfig.name,
                playerAddress: ethersSigner.address,
                chainId: chainId || 0,
                contractAddress: terminalNull.address,
                completed: false,
                attemptsUsed: maxAttempts,
                maxAttempts: maxAttempts,
                startTime: gameStartTimeRef.current,
                endTime: Date.now(),
                guessHistory: nextGuessHistory.map((entry) => ({
                  guess: entry.guess,
                  correctHandle: entry.correctHandle,
                  misplacedHandle: entry.misplacedHandle,
                  timestamp: Date.now(),
                })),
              };
              GameHistoryStorage.saveRecord(record);
            }
          }

          if (sessionCompleted) {
            setMessage("ACCESS GRANTED! Level completed!");
          } else if (sessionAttemptsLeft === 0) {
            setMessage("ACCESS DENIED! No attempts left.");
          } else {
            setMessage(
              `Result: ${resultData.correct} Correct, ${resultData.misplaced} Misplaced`
            );
          }
        } catch (e) {
          setMessage(`Guess submission failed: ${e}`);
        } finally {
          setIsSubmitting(false);
        }
      };

      run();
    },
    [
      canSubmitGuess,
      terminalNull.address,
      terminalNull.abi,
      instance,
      ethersSigner,
      chainId,
      levelId,
      fhevmDecryptionSignatureStorage,
      sameChain,
      sameSigner,
    ]
  );

  useEffect(() => {
    if (!terminalNull.address || !ethersReadonlyProvider) {
      return;
    }

    const contract = new ethers.Contract(
      terminalNull.address,
      terminalNull.abi,
      ethersReadonlyProvider
    );

    const loadSession = async () => {
      try {
        const session = await contract.getGameSession(
          ethersSigner?.address || ethers.ZeroAddress,
          levelId
        );
        setGameSession({
          attemptsLeft: session.attemptsLeft,
          completed: session.completed,
          active: session.active,
        });
        // Sync ref and state with session state
        isCompletedRef.current = session.completed;
        setIsCompleted(session.completed);
      } catch {
        setGameSession(null);
        isCompletedRef.current = false;
        setIsCompleted(false);
      }
    };

    loadSession();
  }, [terminalNull.address, terminalNull.abi, ethersReadonlyProvider, ethersSigner, levelId]);

  return {
    contractAddress: terminalNull.address,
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
  };
};

