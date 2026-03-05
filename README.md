# StellarPay — Stellar Testnet Payment dApp

A decentralized payment application built on the **Stellar Testnet** that lets you connect your Freighter wallet, send XLM payments, and view transaction history — all from a sleek, modern interface.

![StellarPay Welcome Screen](screenshots/01-welcome.png)

## ✨ Features

- **🔗 Wallet Connection** — Seamless integration with the [Freighter](https://freighter.app) browser extension
- **💰 Balance Display** — Real-time XLM balance from the Stellar Horizon Testnet
- **📤 Send Payments** — Build, sign, and submit XLM transactions with memo support
- **🚰 Friendbot Funding** — One-click testnet account funding (10,000 XLM)
- **📜 Transaction History** — Browse your 10 most recent payments with direction, amounts, and timestamps
- **📋 Copy Address** — One-click clipboard copy of your Stellar public key
- **🎨 Premium UI** — Dark glassmorphism theme with gradient accents and micro-animations

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vanilla HTML / CSS / JavaScript |
| Blockchain SDK | [@stellar/stellar-sdk](https://www.npmjs.com/package/@stellar/stellar-sdk) |
| Wallet | [@stellar/freighter-api](https://www.npmjs.com/package/@stellar/freighter-api) (Freighter browser extension) |
| Dev Server | [Vite](https://vitejs.dev/) |
| Network | Stellar Testnet (no real money) |

## 🚀 Setup Instructions

### Prerequisites

- **Node.js** v18 or higher
- **npm** v9 or higher
- **[Freighter Browser Extension](https://freighter.app)** — install and switch to **Testnet**

### Run Locally

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/stellar-payment-dapp.git
cd stellar-payment-dapp

# 2. Install dependencies
npm install

# 3. Start the dev server
npm run dev
```

The app will be running at **http://localhost:5173**

### Build for Production

```bash
npm run build
npm run preview  # Preview the production build
```

## 📸 Screenshots

### Welcome Screen
The landing page prompts users to connect their Freighter wallet.

![Welcome Screen](screenshots/01-welcome.png)

### Wallet Connected & Balance Displayed
Once connected, the dashboard shows your account address, XLM balance, and Friendbot faucet. The balance updates in real-time after transactions.

![Wallet Connected](screenshots/02-wallet-connected.png)

### Successful Testnet Transaction & Result
After sending a payment, a success toast shows with an Explorer link. The transaction history updates with sent/received entries and the balance reflects the change.

![Transaction Success](screenshots/03-transaction-success.png)

## 📂 Project Structure

```
stellar-payment-dapp/
├── index.html          # Main HTML page
├── styles.css          # Premium dark theme CSS
├── app.js              # Core dApp logic (wallet, payments, history)
├── package.json        # Dependencies & scripts
├── .gitignore          # Git ignore rules
├── screenshots/        # App screenshots for README
│   ├── 01-welcome.png
│   ├── 02-wallet-connected.png
│   └── 03-transaction-success.png
└── README.md           # This file
```

## 🔧 How It Works

1. **Connect** — Click "Connect Freighter Wallet" to authorize the dApp via the Freighter extension
2. **Fund** — If your testnet account is new, click "Fund with Friendbot" to receive 10,000 test XLM
3. **Send** — Enter a destination Stellar address, amount, optional memo, and click "Send Payment"
4. **View** — Check the "Recent Transactions" section for your payment history

> **Note:** This dApp runs on the **Stellar Testnet** — all XLM is free test currency with no real-world value.

## 📝 License

MIT
