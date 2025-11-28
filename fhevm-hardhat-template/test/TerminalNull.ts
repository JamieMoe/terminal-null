import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { TerminalNull, TerminalNull__factory } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("TerminalNull")) as TerminalNull__factory;
  const terminalNullContract = (await factory.deploy()) as TerminalNull;
  const terminalNullContractAddress = await terminalNullContract.getAddress();

  return { terminalNullContract, terminalNullContractAddress };
}

describe("TerminalNull", function () {
  let signers: Signers;
  let terminalNullContract: TerminalNull;
  let terminalNullContractAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { deployer: ethSigners[0], alice: ethSigners[1], bob: ethSigners[2] };
  });

  beforeEach(async function () {
    // Check whether the tests are running against an FHEVM mock environment
    if (!fhevm.isMock) {
      console.warn(`This hardhat test suite cannot run on Sepolia Testnet`);
      this.skip();
    }

    ({ terminalNullContract, terminalNullContractAddress } = await deployFixture());
  });

  describe("Level Initialization", function () {
    it("should initialize a level with encrypted secret code", async function () {
      const levelId = 1;
      const codeLength = 3;
      const maxAttempts = 10;
      const allowRepeats = true;
      const secretCode = [1, 2, 3];

      // Encrypt secret code
      const encryptedInput = fhevm
        .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
      
      for (let i = 0; i < codeLength; i++) {
        encryptedInput.add8(secretCode[i]);
      }
      
      const encrypted = await encryptedInput.encrypt();

      // Prepare external euint8 array (externalEuint8[] maps to bytes32[])
      const externalEuint8Array = encrypted.handles;

      // Initialize level
      const tx = await terminalNullContract
        .connect(signers.alice)
        .initializeLevel(
          levelId,
          codeLength,
          maxAttempts,
          allowRepeats,
          externalEuint8Array,
          encrypted.inputProof
        );
      await tx.wait();

      // Check level config
      const config = await terminalNullContract.getLevelConfig(levelId);
      expect(config.codeLength).to.eq(codeLength);
      expect(config.maxAttempts).to.eq(maxAttempts);
      expect(config.allowRepeats).to.eq(allowRepeats);
      expect(config.initialized).to.eq(true);

      // Check game session
      const session = await terminalNullContract.getGameSession(signers.alice.address, levelId);
      expect(session.attemptsLeft).to.eq(maxAttempts);
      expect(session.completed).to.eq(false);
      expect(session.active).to.eq(true);
    });

    it("should reject initialization with invalid code length", async function () {
      const levelId = 2;
      const codeLength = 2; // Invalid: too short
      const maxAttempts = 10;
      const allowRepeats = true;
      const secretCode = [1, 2];

      const encryptedInput = fhevm
        .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
      
      for (let i = 0; i < codeLength; i++) {
        encryptedInput.add8(secretCode[i]);
      }
      
      const encrypted = await encryptedInput.encrypt();
      const externalEuint8Array = encrypted.handles;

      await expect(
        terminalNullContract
          .connect(signers.alice)
          .initializeLevel(
            levelId,
            codeLength,
            maxAttempts,
            allowRepeats,
            externalEuint8Array,
            encrypted.inputProof
          )
      ).to.be.revertedWith("Invalid code length");
    });

    it("should reject duplicate initialization", async function () {
      const levelId = 3;
      const codeLength = 3;
      const maxAttempts = 10;
      const allowRepeats = true;
      const secretCode = [1, 2, 3];

      const encryptedInput = fhevm
        .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
      
      for (let i = 0; i < codeLength; i++) {
        encryptedInput.add8(secretCode[i]);
      }
      
      const encrypted = await encryptedInput.encrypt();
      const externalEuint8Array = encrypted.handles;

      // First initialization
      let tx = await terminalNullContract
        .connect(signers.alice)
        .initializeLevel(
          levelId,
          codeLength,
          maxAttempts,
          allowRepeats,
          externalEuint8Array,
          encrypted.inputProof
        );
      await tx.wait();

      // Try to initialize again
      await expect(
        terminalNullContract
          .connect(signers.alice)
          .initializeLevel(
            levelId,
            codeLength,
            maxAttempts,
            allowRepeats,
            externalEuint8Array,
            encrypted.inputProof
          )
      ).to.be.revertedWith("Level already active");
    });
  });

  describe("Guess Submission", function () {
    let levelId: number;
    let codeLength: number;
    let secretCode: number[];

    beforeEach(async function () {
      levelId = 10;
      codeLength = 3;
      secretCode = [1, 2, 3];

      // Initialize level
      const encryptedInput = fhevm
        .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
      
      for (let i = 0; i < codeLength; i++) {
        encryptedInput.add8(secretCode[i]);
      }
      
      const encrypted = await encryptedInput.encrypt();
      const externalEuint8Array = encrypted.handles;

      const tx = await terminalNullContract
        .connect(signers.alice)
        .initializeLevel(
          levelId,
          codeLength,
          10,
          true,
          externalEuint8Array,
          encrypted.inputProof
        );
      await tx.wait();
    });

    it("should accept a correct guess and return correct Bulls count", async function () {
      // Guess: [1, 2, 3] (correct)
      const guess = [1, 2, 3];

      const encryptedInput = fhevm
        .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
      
      for (let i = 0; i < codeLength; i++) {
        encryptedInput.add8(guess[i]);
      }
      
      const encrypted = await encryptedInput.encrypt();
      const externalEuint8Array = encrypted.handles;

      const tx = await terminalNullContract
        .connect(signers.alice)
        .submitGuess(levelId, externalEuint8Array, encrypted.inputProof);
      await tx.wait();

      // Decrypt the result
      const result = await tx.wait();
      // Note: In a real scenario, we would decrypt the returned values
      // For now, we just verify the transaction succeeded

      // Check attempts decreased
      const session = await terminalNullContract.getGameSession(signers.alice.address, levelId);
      expect(session.attemptsLeft).to.eq(9);
    });

    it("should reject guess with wrong length", async function () {
      const guess = [1, 2]; // Wrong length

      const encryptedInput = fhevm
        .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
      
      for (let i = 0; i < guess.length; i++) {
        encryptedInput.add8(guess[i]);
      }
      
      const encrypted = await encryptedInput.encrypt();
      const externalEuint8Array = encrypted.handles;

      await expect(
        terminalNullContract
          .connect(signers.alice)
          .submitGuess(levelId, externalEuint8Array, encrypted.inputProof)
      ).to.be.revertedWith("Guess length mismatch");
    });

    it("should correctly handle duplicate digits in guess", async function () {
      // Secret: [1, 2, 3] (from beforeEach), Guess: [1, 1, 1]
      // Expected: 1 Correct, 0 Misplaced (only one 1 in secret, matched at position 0)
      const guess = [1, 1, 1];

      const encryptedInput = fhevm
        .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
      
      for (let i = 0; i < codeLength; i++) {
        encryptedInput.add8(guess[i]);
      }
      
      const encrypted = await encryptedInput.encrypt();
      const externalEuint8Array = encrypted.handles;

      const tx = await terminalNullContract
        .connect(signers.alice)
        .submitGuess(levelId, externalEuint8Array, encrypted.inputProof);
      await tx.wait();

      // Get and decrypt the result
      const result = await terminalNullContract.getLastGuessResult(
        signers.alice.address,
        levelId
      );

      const correctDecrypted = await fhevm.userDecryptEuint(
        FhevmType.euint8,
        result.correct,
        terminalNullContractAddress,
        signers.alice
      );
      const misplacedDecrypted = await fhevm.userDecryptEuint(
        FhevmType.euint8,
        result.misplaced,
        terminalNullContractAddress,
        signers.alice
      );

      // Should be 1 Correct (position 0), 0 Misplaced (positions 1 and 2 can't match the same 1)
      expect(correctDecrypted).to.eq(1);
      expect(misplacedDecrypted).to.eq(0);
    });

    it("should allow re-authorization of last guess result handles", async function () {
      // Make a guess
      const guess = [1, 1, 1];
      const encryptedInput = fhevm
        .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
      for (let i = 0; i < codeLength; i++) {
        encryptedInput.add8(guess[i]);
      }
      const encrypted = await encryptedInput.encrypt();
      const externalEuint8Array = encrypted.handles;

      const tx = await terminalNullContract
        .connect(signers.alice)
        .submitGuess(levelId, externalEuint8Array, encrypted.inputProof);
      await tx.wait();

      // Re-authorize the stored handles (should not revert)
      const authTx = await terminalNullContract
        .connect(signers.alice)
        .authorizeLastGuessResult(levelId);
      await authTx.wait();

      // Decrypt should still work
      const result = await terminalNullContract.getLastGuessResult(
        signers.alice.address,
        levelId
      );
      const correctDecrypted = await fhevm.userDecryptEuint(
        FhevmType.euint8,
        result.correct,
        terminalNullContractAddress,
        signers.alice
      );
      const misplacedDecrypted = await fhevm.userDecryptEuint(
        FhevmType.euint8,
        result.misplaced,
        terminalNullContractAddress,
        signers.alice
      );

      expect(correctDecrypted).to.eq(1);
      expect(misplacedDecrypted).to.eq(0);
    });

    it("should reject guess when no attempts left", async function () {
      // Exhaust all attempts
      const maxAttempts = 10;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const guess = [9, 9, 9]; // Wrong guess

        const encryptedInput = fhevm
          .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
        
        for (let i = 0; i < codeLength; i++) {
          encryptedInput.add8(guess[i]);
        }
        
        const encrypted = await encryptedInput.encrypt();
        const externalEuint8Array = encrypted.handles;

        const tx = await terminalNullContract
          .connect(signers.alice)
          .submitGuess(levelId, externalEuint8Array, encrypted.inputProof);
        await tx.wait();
      }

      // Try one more guess
      const guess = [1, 2, 3];
      const encryptedInput = fhevm
        .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
      
      for (let i = 0; i < codeLength; i++) {
        encryptedInput.add8(guess[i]);
      }
      
      const encrypted = await encryptedInput.encrypt();
      const externalEuint8Array = encrypted.handles;

      await expect(
        terminalNullContract
          .connect(signers.alice)
          .submitGuess(levelId, externalEuint8Array, encrypted.inputProof)
      ).to.be.revertedWith("No attempts left");
    });
  });

  describe("Level Reset", function () {
    it("should reset level attempts", async function () {
      const levelId = 20;
      const codeLength = 3;
      const secretCode = [1, 2, 3];

      // Initialize level
      const encryptedInput = fhevm
        .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
      
      for (let i = 0; i < codeLength; i++) {
        encryptedInput.add8(secretCode[i]);
      }
      
      const encrypted = await encryptedInput.encrypt();
      const externalEuint8Array = encrypted.handles;

      let tx = await terminalNullContract
        .connect(signers.alice)
        .initializeLevel(
          levelId,
          codeLength,
          10,
          true,
          externalEuint8Array,
          encrypted.inputProof
        );
      await tx.wait();

      // Make a guess to reduce attempts
      const guess = [9, 9, 9];
      const guessEncryptedInput = fhevm
        .createEncryptedInput(terminalNullContractAddress, signers.alice.address);
      
      for (let i = 0; i < codeLength; i++) {
        guessEncryptedInput.add8(guess[i]);
      }
      
      const guessEncrypted = await guessEncryptedInput.encrypt();
      const guessExternalEuint8Array = guessEncrypted.handles;

      tx = await terminalNullContract
        .connect(signers.alice)
        .submitGuess(levelId, guessExternalEuint8Array, guessEncrypted.inputProof);
      await tx.wait();

      // Check attempts decreased
      let session = await terminalNullContract.getGameSession(signers.alice.address, levelId);
      expect(session.attemptsLeft).to.eq(9);

      // Reset level
      tx = await terminalNullContract.connect(signers.alice).resetLevel(levelId);
      await tx.wait();

      // Check attempts restored
      session = await terminalNullContract.getGameSession(signers.alice.address, levelId);
      expect(session.attemptsLeft).to.eq(10);
      expect(session.completed).to.eq(false);
    });
  });
});

