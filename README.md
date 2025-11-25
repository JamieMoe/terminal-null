# TerminalNull

A fully homomorphic encryption (FHE) based code-breaking game built on Ethereum. Players attempt to crack encrypted secret codes using a bulls and cows style guessing mechanism, with all game logic executed on-chain using encrypted types.

## Overview

TerminalNull is a decentralized application that demonstrates the power of fully homomorphic encryption in blockchain gaming. The game allows players to:

- Initialize game levels with encrypted secret codes
- Submit encrypted guesses and receive encrypted feedback
- Decrypt results using FHEVM relayer infrastructure
- Track progress across multiple difficulty levels

## Architecture

The project consists of two main components:

### Smart Contracts (`fhevm-hardhat-template/`)

- **TerminalNull.sol**: Main game contract implementing encrypted code-breaking logic
- Uses FHEVM encrypted types (`euint8`) for all sensitive game data
- Supports configurable levels with different code lengths and difficulty settings
- Implements bulls and cows matching algorithm entirely on encrypted data

### Frontend (`terminalnull-frontend/`)

- Next.js 15 application with static export support
- Dual-mode operation: Mock (local development) and Relayer (production)
- Wallet integration with MetaMask and EIP-6963 support
- Terminal-style UI with boot sequence and game interface
- Persistent wallet state and automatic reconnection

## Features

- **Fully Encrypted Game Logic**: All secret codes and guesses are encrypted using FHEVM
- **On-Chain Verification**: Game rules enforced by smart contracts
- **Multiple Difficulty Levels**: Configurable code lengths (3-6 digits) and attempt limits
- **Wallet Persistence**: Automatic reconnection and state restoration
- **Static Export Ready**: Fully static Next.js build for easy deployment

## Getting Started

### Prerequisites

- Node.js >= 20
- npm >= 7.0.0
- Hardhat node (for local development)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd TerminalNull
```

2. Install dependencies for smart contracts:
```bash
cd fhevm-hardhat-template
npm install
```

3. Install dependencies for frontend:
```bash
cd ../terminalnull-frontend
npm install
```

### Development

#### Smart Contracts

Compile contracts:
```bash
cd fhevm-hardhat-template
npm run compile
```

Run tests:
```bash
npm test
```

Deploy to local network:
```bash
npx hardhat deploy --network localhost
```

#### Frontend

Development with mock (requires local Hardhat node):
```bash
cd terminalnull-frontend
npm run dev:mock
```

Development with relayer:
```bash
npm run dev
```

Build for production:
```bash
npm run build
```

## Project Structure

```
TerminalNull/
├── fhevm-hardhat-template/     # Smart contract development
│   ├── contracts/              # Solidity contracts
│   ├── deploy/                 # Deployment scripts
│   ├── test/                   # Test files
│   └── tasks/                  # Hardhat tasks
│
└── terminalnull-frontend/       # Frontend application
    ├── app/                    # Next.js app directory
    ├── components/             # React components
    ├── fhevm/                  # FHEVM integration
    ├── hooks/                  # React hooks
    └── scripts/               # Build and utility scripts
```

## Technology Stack

- **Smart Contracts**: Solidity, Hardhat, FHEVM
- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS
- **Encryption**: FHEVM encrypted types (euint8)
- **Wallet**: Ethers.js, MetaMask, EIP-6963

## License

See LICENSE file in `fhevm-hardhat-template/` directory.

## Contributing

This project demonstrates FHEVM capabilities in a gaming context. Contributions and improvements are welcome.

