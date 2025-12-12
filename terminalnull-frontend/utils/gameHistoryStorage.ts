export type GameHistoryRecord = {
  id: string; // Unique record ID (timestamp + levelId)
  levelId: number;
  levelName: string;
  playerAddress: string;
  chainId: number;
  contractAddress: string;
  completed: boolean;
  attemptsUsed: number;
  maxAttempts: number;
  startTime: number; // Timestamp
  endTime: number; // Timestamp
  guessHistory: Array<{
    guess: number[];
    correctHandle?: string; // Encrypted handle
    misplacedHandle?: string; // Encrypted handle
    correct?: number; // Decrypted value (if available)
    misplaced?: number; // Decrypted value (if available)
    timestamp: number;
  }>;
  secretCodeHandles?: string[]; // Encrypted secret code handles (for future decryption)
};

const STORAGE_KEY = "terminalnull_game_history";

export class GameHistoryStorage {
  static saveRecord(record: GameHistoryRecord): void {
    try {
      const records = this.getAllRecords();
      records.push(record);
      // Sort by endTime descending (newest first)
      records.sort((a, b) => b.endTime - a.endTime);
      // Keep only last 100 records
      const limitedRecords = records.slice(0, 100);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(limitedRecords));
    } catch (error) {
      console.error("Failed to save game history record:", error);
    }
  }

  static getAllRecords(): GameHistoryRecord[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) {
        return [];
      }
      return JSON.parse(data) as GameHistoryRecord[];
    } catch (error) {
      console.error("Failed to load game history records:", error);
      return [];
    }
  }

  static getRecordsByLevel(levelId: number): GameHistoryRecord[] {
    return this.getAllRecords().filter((record) => record.levelId === levelId);
  }

  static getRecordById(id: string): GameHistoryRecord | null {
    const records = this.getAllRecords();
    return records.find((record) => record.id === id) || null;
  }

  static updateRecord(id: string, updates: Partial<GameHistoryRecord>): void {
    try {
      const records = this.getAllRecords();
      const index = records.findIndex((record) => record.id === id);
      if (index !== -1) {
        records[index] = { ...records[index], ...updates };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      }
    } catch (error) {
      console.error("Failed to update game history record:", error);
    }
  }

  static clearAllRecords(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error("Failed to clear game history records:", error);
    }
  }

  static deleteRecord(id: string): void {
    try {
      const records = this.getAllRecords();
      const filtered = records.filter((record) => record.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    } catch (error) {
      console.error("Failed to delete game history record:", error);
    }
  }
}

