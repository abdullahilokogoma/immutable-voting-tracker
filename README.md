# Immutable Voting Record and Legislative Action Tracker for Politicians

A blockchain-based decentralized application (dApp) built on the Stacks Bitcoin Layer 2 that creates immutable, transparent, and auditable records of political voting patterns and legislative actions. This system leverages Clarity smart contracts to ensure data integrity, security, and public accountability while maintaining the highest standards of transparency.

## Key Features

- **Immutable Voting Records**: Permanent, tamper-proof storage of politician voting records on the Stacks blockchain
- **Transparent Accountability**: Complete audit trail of all legislative actions and voting patterns
- **Politician Profiles**: Comprehensive profiles linking voting records to individual politicians
- **Legislative Action Tracking**: Real-time tracking of bill submissions, amendments, and outcomes
- **Advanced Search & Filtering**: Query voting records by politician, date range, bill category, or vote type
- **Verification & Audit Mechanisms**: Cryptographic verification and complete audit trails for all records
- **Public Dashboard**: Real-time statistics, trends, and interactive visualizations of voting patterns
- **Data Export**: Generate and export voting pattern reports in multiple formats (CSV, JSON, PDF)
- **Bitcoin Settlement**: Stacks anchors to Bitcoin, providing maximum security and finality

## Technology Stack

### Blockchain & Smart Contracts
- **Stacks**: Bitcoin Layer 2 blockchain with Proof of Transfer (PoX) consensus
- **Clarity**: Purpose-built smart contract language for security and predictability
- **Bitcoin**: Settlement layer providing immutability and security

### Backend
- **Node.js**: JavaScript runtime for server-side logic
- **Express.js**: Web framework for API endpoints
- **PostgreSQL**: Relational database for off-chain data indexing
- **Redis**: In-memory cache for performance optimization
- **Stacks API**: Blockchain interaction and event monitoring

### Frontend
- **Next.js**: React framework with server-side rendering
- **React**: UI component library
- **Zustand**: Lightweight state management
- **TailwindCSS**: Utility-first CSS framework
- **Stacks.js**: JavaScript SDK for Stacks blockchain interaction

### Development & Testing
- **Clarinet**: Clarity smart contract development environment
- **Vitest**: Unit testing framework for smart contracts
- **TypeScript**: Type-safe JavaScript for development

## Prerequisites

Before setting up the project, ensure you have the following installed:

- **Node.js**: Version 18.0.0 or higher
- **npm**: Version 9.0.0 or higher (or yarn/pnpm)
- **Clarinet**: Latest version (install via `cargo install clarinet`)
- **Rust**: Required for Clarinet (install from https://rustup.rs/)
- **Git**: For version control
- **Stacks Wallet**: Browser extension for transaction signing (https://www.xverse.app/)

### Optional but Recommended
- **Docker**: For running PostgreSQL and Redis locally
- **VS Code**: With Clarity extension for smart contract development
- **Postman**: For API testing

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/voting-tracker.git
cd voting-tracker
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Install Clarinet (if not already installed)

```bash
cargo install clarinet
```

### 4. Verify Installation

```bash
clarinet --version
npm --version
node --version
```

### 5. Set Up Environment Variables

Create a `.env.local` file in the project root:

```bash
# Stacks Network Configuration
NEXT_PUBLIC_STACKS_NETWORK=testnet
NEXT_PUBLIC_STACKS_API_URL=https://api.testnet.hiro.so

# Backend API
NEXT_PUBLIC_API_URL=http://localhost:3001
API_PORT=3001

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/voting_tracker
REDIS_URL=redis://localhost:6379

# Wallet Configuration
NEXT_PUBLIC_WALLET_NETWORK=testnet
```

### 6. Set Up Smart Contract Configuration

Edit `settings/Testnet.toml` with your testnet account:

```toml
[network]
name = "testnet"
stacks_node_rpc_address = "https://api.testnet.hiro.so"
deployment_fee_rate = 10

[accounts.deployer]
mnemonic = "your twelve word mnemonic phrase here"
```

## Configuration

### Clarinet Configuration

The `Clarinet.toml` file defines the project structure and smart contract settings:

```toml
[project]
name = "Immutable-Voting-Record-and-Legislative-Action-Tracker-for-Politicians"
description = "Blockchain-based voting record tracker"
authors = ["Your Name"]
telemetry = false
```

### Network Settings

Three network configurations are provided:

- **Devnet** (`settings/Devnet.toml`): Local development network
- **Testnet** (`settings/Testnet.toml`): Stacks testnet for testing
- **Mainnet** (`settings/Mainnet.toml`): Production Stacks mainnet

## Usage

### Running the Development Environment

#### 1. Start Clarinet REPL (Smart Contract Development)

```bash
clarinet console
```

This opens an interactive environment for testing Clarity contracts.

#### 2. Run Smart Contract Tests

```bash
npm test
```

Run all unit tests with coverage:

```bash
npm run test:report
```

Watch mode for continuous testing:

```bash
npm run test:watch
```

#### 3. Start Backend Server

```bash
npm run dev:backend
```

The API server will start on `http://localhost:3001`

#### 4. Start Frontend Development Server

```bash
npm run dev:frontend
```

The frontend will be available at `http://localhost:3000`

### Interacting with Smart Contracts

#### Deploy to Testnet

```bash
clarinet deployments generate --testnet
```

#### Execute Contract Functions

```bash
clarinet contract call <contract-name> <function-name> <args>
```

#### Query Contract State

```bash
clarinet contract read <contract-name> <function-name>
```

## Smart Contract Deployment

### Testnet Deployment

1. Ensure your testnet account has sufficient STX for deployment fees
2. Update `settings/Testnet.toml` with your mnemonic
3. Deploy contracts:

```bash
clarinet deployments generate --testnet
clarinet deployments apply --testnet
```

### Mainnet Deployment

1. Secure your mainnet mnemonic in a secure environment
2. Update `settings/Mainnet.toml` with your production mnemonic
3. Deploy with caution:

```bash
clarinet deployments generate --mainnet
clarinet deployments apply --mainnet
```

### Verification

After deployment, verify contracts on the Stacks blockchain:

```bash
clarinet contract info <contract-address>
```

## Project Structure

```
voting-tracker/
├── contracts/                 # Clarity smart contracts
│   ├── voting-record.clar    # Core voting record contract
│   ├── politician-profile.clar
│   ├── bill-registry.clar
│   └── audit-trail.clar
├── tests/                     # Smart contract unit tests
│   ├── voting-record.test.ts
│   ├── politician-profile.test.ts
│   └── integration.test.ts
├── settings/                  # Network configurations
│   ├── Devnet.toml
│   ├── Testnet.toml
│   └── Mainnet.toml
├── src/                       # Frontend and backend source code
│   ├── pages/                # Next.js pages
│   ├── components/           # React components
│   ├── services/             # API and blockchain services
│   ├── hooks/                # Custom React hooks
│   └── types/                # TypeScript type definitions
├── Clarinet.toml             # Clarinet project configuration
├── package.json              # Project dependencies
├── tsconfig.json             # TypeScript configuration
├── vitest.config.js          # Vitest configuration
└── README.md                 # This file
```

## Contributing

We welcome contributions from developers, researchers, and community members. Please follow these guidelines:

### Getting Started

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature-name`
3. Make your changes and commit: `git commit -m "Add your feature"`
4. Push to the branch: `git push origin feature/your-feature-name`
5. Submit a pull request

### Code Standards

- Follow Clarity best practices for smart contracts
- Use TypeScript for all JavaScript code
- Write unit tests for new functionality
- Ensure all tests pass before submitting PR
- Document complex logic with comments

### Commit Message Format

```
type(scope): subject

body

footer
```

Examples:
- `feat(contracts): add voting record submission function`
- `fix(frontend): resolve dashboard loading issue`
- `docs(readme): update installation instructions`

## Testing

### Run All Tests

```bash
npm test
```

### Run Specific Test File

```bash
npm test -- tests/voting-record.test.ts
```

### Generate Coverage Report

```bash
npm run test:report
```

### Watch Mode

```bash
npm run test:watch
```

## License

This project is licensed under the MIT License. See the LICENSE file for details.

## Contact & Support

### Getting Help

- **Documentation**: See PRODUCT_REQUIREMENTS_DOCUMENT.md for detailed specifications
- **Issues**: Report bugs or request features via GitHub Issues
- **Discussions**: Join community discussions on GitHub Discussions
- **Email**: contact@votingtracker.dev

### Community

- **Twitter**: @VotingTrackerDev
- **Discord**: [Join our Discord server](https://discord.gg/votingtracker)
- **GitHub Discussions**: [Community forum](https://github.com/votingtracker/discussions)

### Security

For security vulnerabilities, please email security@votingtracker.dev instead of using the issue tracker.

## Acknowledgments

- Stacks Foundation for the Bitcoin L2 infrastructure
- Clarity language designers for security-first smart contract development
- Community contributors and testers

---

**Last Updated**: October 23, 2025  
**Version**: 1.0.0

