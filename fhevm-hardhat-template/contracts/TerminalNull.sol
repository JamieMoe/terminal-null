// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint8, externalEuint8, ebool} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title TerminalNull
/// @notice Encrypted code-breaking game (bulls & cows style).
contract TerminalNull is ZamaEthereumConfig {
    // Hard cap; we keep arrays fixed-size on-chain.
    uint8 public constant MAX_CODE_LENGTH = 6;
    // Default-ish upper bound; per-level can be smaller.
    uint8 public constant MAX_ATTEMPTS = 10;

    struct LevelConfig {
        uint8 codeLength;      // 3..6
        uint8 maxAttempts;
        bool allowRepeats;
        bool initialized;
    }

    struct GameSession {
        euint8[MAX_CODE_LENGTH] secretCode;
        uint8 attemptsLeft;
        bool completed;
        bool active;
    }

    mapping(uint8 => LevelConfig) public levelConfigs;
    
    mapping(address => mapping(uint8 => GameSession)) public gameSessions;
    
    mapping(address => mapping(uint8 => GuessResult)) public lastGuessResults;
    
    struct GuessResult {
        euint8 correct;
        euint8 misplaced;
    }

    event LevelInitialized(address indexed player, uint8 indexed levelId, uint8 codeLength);
    event GuessSubmitted(address indexed player, uint8 indexed levelId, uint8 attemptsLeft);
    event LevelCompleted(address indexed player, uint8 indexed levelId, uint8 attemptsUsed);
    event LevelFailed(address indexed player, uint8 indexed levelId);

    /// @notice Start a level for the caller (they provide the encrypted secret).
    function initializeLevel(
        uint8 levelId,
        uint8 codeLength,
        uint8 maxAttempts,
        bool allowRepeats,
        externalEuint8[] calldata encryptedSecretCode,
        bytes calldata inputProof
    ) external {
        require(codeLength >= 3 && codeLength <= MAX_CODE_LENGTH, "Invalid code length");
        require(maxAttempts > 0 && maxAttempts <= MAX_ATTEMPTS, "Invalid max attempts");
        require(encryptedSecretCode.length == codeLength, "Code length mismatch");

        GameSession storage session = gameSessions[msg.sender][levelId];
        require(!session.active, "Level already active");

        levelConfigs[levelId] = LevelConfig({
            codeLength: codeLength,
            maxAttempts: maxAttempts,
            allowRepeats: allowRepeats,
            initialized: true
        });

        session.attemptsLeft = maxAttempts;
        session.completed = false;
        session.active = true;

        for (uint8 i = 0; i < codeLength; i++) {
            session.secretCode[i] = FHE.fromExternal(encryptedSecretCode[i], inputProof);
            FHE.allowThis(session.secretCode[i]);
        }

        emit LevelInitialized(msg.sender, levelId, codeLength);
    }

    /// @notice Submit a guess. Returns encrypted bulls/cows counts.
    function submitGuess(
        uint8 levelId,
        externalEuint8[] calldata encryptedGuess,
        bytes calldata inputProof
    ) external returns (euint8 correct, euint8 misplaced) {
        LevelConfig memory config = levelConfigs[levelId];
        require(config.initialized, "Level not initialized");
        require(encryptedGuess.length == config.codeLength, "Guess length mismatch");

        GameSession storage session = gameSessions[msg.sender][levelId];
        require(session.active, "Session not active");
        require(!session.completed, "Level already completed");
        require(session.attemptsLeft > 0, "No attempts left");

        session.attemptsLeft--;

        euint8[MAX_CODE_LENGTH] memory guess;
        for (uint8 i = 0; i < config.codeLength; i++) {
            guess[i] = FHE.fromExternal(encryptedGuess[i], inputProof);
        }

        // Bulls: right digit, right spot.
        correct = FHE.asEuint8(0);
        for (uint8 i = 0; i < config.codeLength; i++) {
            ebool isMatch = FHE.eq(guess[i], session.secretCode[i]);
            euint8 matchValue = FHE.select(isMatch, FHE.asEuint8(1), FHE.asEuint8(0));
            correct = FHE.add(correct, matchValue);
        }

        // Cows: right digit, wrong spot (greedy matching; each secret position can be used once).
        misplaced = FHE.asEuint8(0);
        
        for (uint8 i = 0; i < config.codeLength; i++) {
            ebool isBull = FHE.eq(guess[i], session.secretCode[i]);
            ebool isNotBull = FHE.not(isBull);
            
            ebool foundMatch = FHE.asEbool(false);
            
            for (uint8 j = 0; j < config.codeLength; j++) {
                if (i != j) {
                    ebool digitMatch = FHE.eq(guess[i], session.secretCode[j]);
                    
                    ebool jIsNotBull = FHE.not(FHE.eq(guess[j], session.secretCode[j]));
                    
                    ebool jIsAvailable = jIsNotBull;
                    
                    for (uint8 k = 0; k < i; k++) {
                        ebool kIsNotBull = FHE.not(FHE.eq(guess[k], session.secretCode[k]));
                        ebool kMatchesJ = FHE.eq(guess[k], session.secretCode[j]);
                        ebool kWouldUseJ = FHE.and(kIsNotBull, kMatchesJ);
                        jIsAvailable = FHE.and(jIsAvailable, FHE.not(kWouldUseJ));
                    }
                    
                    ebool canUseJ = FHE.and(digitMatch, jIsAvailable);
                    foundMatch = FHE.or(foundMatch, canUseJ);
                }
            }
            
            ebool isCow = FHE.and(isNotBull, foundMatch);
            euint8 cowValue = FHE.select(isCow, FHE.asEuint8(1), FHE.asEuint8(0));
            misplaced = FHE.add(misplaced, cowValue);
        }

        emit GuessSubmitted(msg.sender, levelId, session.attemptsLeft);

        if (session.completed) {
            emit LevelCompleted(msg.sender, levelId, config.maxAttempts - session.attemptsLeft);
        } else if (session.attemptsLeft == 0) {
            emit LevelFailed(msg.sender, levelId);
        }

        // Persist + allow userDecrypt on the stored handles.
        GuessResult storage stored = lastGuessResults[msg.sender][levelId];
        stored.correct = correct;
        stored.misplaced = misplaced;

        FHE.allowThis(stored.correct);
        FHE.allow(stored.correct, msg.sender);
        FHE.allowThis(stored.misplaced);
        FHE.allow(stored.misplaced, msg.sender);
    }

    /// @notice Read-only helper.
    function getLevelConfig(uint8 levelId) external view returns (LevelConfig memory config) {
        config = levelConfigs[levelId];
    }

    /// @notice Read-only helper.
    function getGameSession(
        address player,
        uint8 levelId
    ) external view returns (uint8 attemptsLeft, bool completed, bool active) {
        GameSession memory session = gameSessions[player][levelId];
        return (session.attemptsLeft, session.completed, session.active);
    }

    /// @notice Retry the current level (keeps the same encrypted secret).
    function resetLevel(uint8 levelId) external {
        GameSession storage session = gameSessions[msg.sender][levelId];
        require(session.active, "Session not active");
        
        LevelConfig memory config = levelConfigs[levelId];
        session.attemptsLeft = config.maxAttempts;
        session.completed = false;
    }
    
    /// @notice Read-only helper.
    function getLastGuessResult(
        address player,
        uint8 levelId
    ) external view returns (euint8 correct, euint8 misplaced) {
        GuessResult memory result = lastGuessResults[player][levelId];
        return (result.correct, result.misplaced);
    }

    /// @notice Re-grant userDecrypt access for the last result (handy on frontend retries).
    function authorizeLastGuessResult(uint8 levelId) external {
        GameSession memory session = gameSessions[msg.sender][levelId];
        require(session.active, "Session not active");

        GuessResult storage stored = lastGuessResults[msg.sender][levelId];
        FHE.allowThis(stored.correct);
        FHE.allow(stored.correct, msg.sender);
        FHE.allowThis(stored.misplaced);
        FHE.allow(stored.misplaced, msg.sender);
    }

    /// @notice Mark the level as completed (frontend calls after decrypting bulls == codeLength).
    function completeLevel(uint8 levelId) external {
        GameSession storage session = gameSessions[msg.sender][levelId];
        require(session.active, "Session not active");
        require(!session.completed, "Level already completed");
        
        LevelConfig memory config = levelConfigs[levelId];
        session.completed = true;
        
        emit LevelCompleted(msg.sender, levelId, config.maxAttempts - session.attemptsLeft);
    }
}

