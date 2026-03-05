// ============================================================
// STELLAR PAY — Main Application Logic
// Stellar Testnet Payment dApp with Freighter Wallet
// ============================================================

import * as StellarSdk from '@stellar/stellar-sdk';
import {
  isConnected,
  isAllowed,
  requestAccess,
  getAddress,
  signTransaction,
} from '@stellar/freighter-api';

// ---------- Configuration ----------
const HORIZON_URL = 'https://horizon-testnet.stellar.org';
const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;
const FRIENDBOT_URL = 'https://friendbot.stellar.org';
const server = new StellarSdk.Horizon.Server(HORIZON_URL);

// ---------- State ----------
let connectedPublicKey = null;
let isReadOnly = false; // true when connected via manual pubkey (no Freighter signing)

// ---------- DOM Elements ----------
const $connectBtn = document.getElementById('connect-btn');
const $connectBtnText = document.getElementById('connect-btn-text');
const $welcomeConnectBtn = document.getElementById('welcome-connect-btn');
const $manualPubkeyInput = document.getElementById('manual-pubkey');
const $manualConnectBtn = document.getElementById('manual-connect-btn');
const $welcomeSection = document.getElementById('welcome-section');
const $dashboardSection = document.getElementById('dashboard-section');
const $accountAddress = document.getElementById('account-address');
const $xlmBalance = document.getElementById('xlm-balance');
const $copyAddressBtn = document.getElementById('copy-address-btn');
const $refreshBalanceBtn = document.getElementById('refresh-balance-btn');
const $fundBtn = document.getElementById('fund-btn');
const $paymentForm = document.getElementById('payment-form');
const $sendBtn = document.getElementById('send-btn');
const $sendBtnContent = document.getElementById('send-btn-content');
const $sendBtnLoading = document.getElementById('send-btn-loading');
const $historyList = document.getElementById('history-list');
const $refreshHistoryBtn = document.getElementById('refresh-history-btn');
const $disconnectBtn = document.getElementById('disconnect-btn');
const $toastContainer = document.getElementById('toast-container');

// ============================================================
// TOAST NOTIFICATIONS
// ============================================================
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;

  const icons = {
    success: '✓',
    error: '✕',
    info: 'ℹ',
  };

  toast.innerHTML = `
    <span style="font-size:1.1rem;font-weight:700;flex-shrink:0;">${icons[type] || 'ℹ'}</span>
    <span>${message}</span>
  `;

  $toastContainer.appendChild(toast);

  // Auto-remove after 5s
  setTimeout(() => {
    if (toast.parentElement) toast.remove();
  }, 5000);
}

// ============================================================
// UTILITY HELPERS
// ============================================================
function truncateAddress(address) {
  if (!address || address.length < 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-6)}`;
}

function formatDate(dateString) {
  const d = new Date(dateString);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function setLoading(button, loading) {
  button.disabled = loading;
  if (button === $sendBtn) {
    $sendBtnContent.classList.toggle('hidden', loading);
    $sendBtnLoading.classList.toggle('hidden', !loading);
  }
}

// ============================================================
// WALLET CONNECTION
// ============================================================

// Shared helper to show the dashboard once a public key is set
function showDashboard(publicKey, readOnly = false) {
  connectedPublicKey = publicKey;
  isReadOnly = readOnly;

  $welcomeSection.classList.add('hidden');
  $dashboardSection.classList.remove('hidden');
  $accountAddress.textContent = truncateAddress(publicKey);
  $accountAddress.title = publicKey;
  $connectBtnText.textContent = truncateAddress(publicKey);

  // Show / hide read-only banner
  const existingBanner = document.getElementById('readonly-banner');
  if (existingBanner) existingBanner.remove();

  if (readOnly) {
    const banner = document.createElement('div');
    banner.className = 'readonly-banner';
    banner.id = 'readonly-banner';
    banner.innerHTML = '⚠️ Read-only mode — connect Freighter to send payments';
    $dashboardSection.prepend(banner);
  }
}

async function connectWallet() {
  try {
    // Check if Freighter is installed
    const { isConnected: connected } = await isConnected();
    if (!connected) {
      showToast(
        'Freighter wallet not detected. <a href="https://freighter.app" target="_blank">Install it here</a>.',
        'error'
      );
      return;
    }

    // Check if already allowed or request access
    const { isAllowed: allowed } = await isAllowed();
    if (!allowed) {
      const { address: reqAddr, error: reqErr } = await requestAccess();
      if (reqErr) {
        showToast(`Access denied: ${reqErr}`, 'error');
        return;
      }
      if (reqAddr) {
        showDashboard(reqAddr, false);
        showToast('Wallet connected successfully!', 'success');
        await Promise.all([loadBalance(), loadTransactionHistory()]);
        return;
      }
    }

    // Get the public key via getAddress
    const { address: publicKey, error: addrErr } = await getAddress();
    if (addrErr || !publicKey) {
      showToast('Could not retrieve public key from Freighter.', 'error');
      return;
    }

    showDashboard(publicKey, false);
    showToast('Wallet connected successfully!', 'success');

    // Load account data
    await Promise.all([loadBalance(), loadTransactionHistory()]);
  } catch (err) {
    console.error('Wallet connection error:', err);
    showToast(`Wallet connection failed: ${err.message || err}`, 'error');
  }
}

async function connectManual() {
  const pubkey = $manualPubkeyInput.value.trim();

  if (!pubkey) {
    showToast('Please enter a Stellar public key.', 'error');
    return;
  }

  if (!StellarSdk.StrKey.isValidEd25519PublicKey(pubkey)) {
    showToast('Invalid public key. Must start with G and be 56 characters.', 'error');
    return;
  }

  showDashboard(pubkey, true);
  showToast('Connected in read-only mode. Balance and history loaded!', 'info');

  await Promise.all([loadBalance(), loadTransactionHistory()]);
}

function disconnectWallet() {
  connectedPublicKey = null;
  isReadOnly = false;
  $dashboardSection.classList.add('hidden');
  $welcomeSection.classList.remove('hidden');
  $connectBtnText.textContent = 'Connect Wallet';
  $xlmBalance.textContent = '0.00';
  $accountAddress.textContent = '—';
  $manualPubkeyInput.value = '';
  const banner = document.getElementById('readonly-banner');
  if (banner) banner.remove();
  showToast('Wallet disconnected.', 'info');
}

// ============================================================
// ACCOUNT BALANCE
// ============================================================
async function loadBalance() {
  if (!connectedPublicKey) return;

  try {
    const account = await server.loadAccount(connectedPublicKey);
    const nativeBalance = account.balances.find((b) => b.asset_type === 'native');
    const balance = nativeBalance ? parseFloat(nativeBalance.balance).toFixed(2) : '0.00';
    $xlmBalance.textContent = balance;
  } catch (err) {
    if (err?.response?.status === 404) {
      $xlmBalance.textContent = '0.00';
      showToast('Account not found on Testnet. Use Friendbot to fund it!', 'info');
    } else {
      console.error('Balance load error:', err);
      showToast('Failed to load balance.', 'error');
    }
  }
}

// ============================================================
// FRIENDBOT FUNDING
// ============================================================
async function fundWithFriendbot() {
  if (!connectedPublicKey) return;

  $fundBtn.disabled = true;
  $fundBtn.textContent = 'Funding...';

  try {
    const response = await fetch(`${FRIENDBOT_URL}?addr=${connectedPublicKey}`);
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.detail || `Friendbot error (${response.status})`);
    }

    showToast('Account funded with 10,000 XLM! 🎉', 'success');
    await loadBalance();
  } catch (err) {
    console.error('Friendbot error:', err);
    showToast(`Funding failed: ${err.message}`, 'error');
  } finally {
    $fundBtn.disabled = false;
    $fundBtn.innerHTML = `
      <svg class="btn__icon" viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
        <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z"/>
      </svg>
      Fund with Friendbot
    `;
  }
}

// ============================================================
// SEND PAYMENT
// ============================================================
async function sendPayment(e) {
  e.preventDefault();

  if (!connectedPublicKey) {
    showToast('Please connect your wallet first.', 'error');
    return;
  }

  if (isReadOnly) {
    showToast('Sending payments requires the Freighter wallet extension. Please reconnect with Freighter.', 'error');
    return;
  }

  const destination = document.getElementById('destination').value.trim();
  const amount = document.getElementById('amount').value.trim();
  const memo = document.getElementById('memo').value.trim();

  // Validation
  if (!StellarSdk.StrKey.isValidEd25519PublicKey(destination)) {
    showToast('Invalid destination address. Must be a valid Stellar public key (G...).', 'error');
    return;
  }

  if (destination === connectedPublicKey) {
    showToast('Cannot send payment to yourself.', 'error');
    return;
  }

  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    showToast('Please enter a valid amount greater than 0.', 'error');
    return;
  }

  setLoading($sendBtn, true);

  try {
    // Load source account
    const sourceAccount = await server.loadAccount(connectedPublicKey);

    // Build transaction
    const txBuilder = new StellarSdk.TransactionBuilder(sourceAccount, {
      fee: StellarSdk.BASE_FEE,
      networkPassphrase: NETWORK_PASSPHRASE,
    });

    // Check if destination exists, if not use createAccount
    let destinationExists = true;
    try {
      await server.loadAccount(destination);
    } catch {
      destinationExists = false;
    }

    if (destinationExists) {
      txBuilder.addOperation(
        StellarSdk.Operation.payment({
          destination,
          asset: StellarSdk.Asset.native(),
          amount: numAmount.toFixed(7),
        })
      );
    } else {
      // Create account if it doesn't exist
      txBuilder.addOperation(
        StellarSdk.Operation.createAccount({
          destination,
          startingBalance: numAmount.toFixed(7),
        })
      );
    }

    // Add memo if provided
    if (memo) {
      txBuilder.addMemo(StellarSdk.Memo.text(memo));
    }

    // Set timeout and build
    const tx = txBuilder.setTimeout(60).build();

    // Sign with Freighter
    const { signedTxXdr, error: signErr } = await signTransaction(tx.toXDR(), {
      networkPassphrase: NETWORK_PASSPHRASE,
    });

    if (signErr || !signedTxXdr) {
      showToast('Transaction signing was cancelled or failed.', 'error');
      return;
    }

    // Submit transaction
    const txObj = StellarSdk.TransactionBuilder.fromXDR(signedTxXdr, NETWORK_PASSPHRASE);
    const result = await server.submitTransaction(txObj);

    showToast(
      `Payment of ${numAmount} XLM sent successfully! <a href="https://stellar.expert/explorer/testnet/tx/${result.hash}" target="_blank">View on Explorer →</a>`,
      'success'
    );

    // Reset form
    $paymentForm.reset();

    // Refresh balance and history
    await Promise.all([loadBalance(), loadTransactionHistory()]);
  } catch (err) {
    console.error('Payment error:', err);

    let msg = 'Payment failed.';
    if (err?.response?.data?.extras?.result_codes) {
      const codes = err.response.data.extras.result_codes;
      msg = `Payment failed: ${codes.transaction || ''} ${(codes.operations || []).join(', ')}`;
    } else if (err?.message) {
      msg = `Payment failed: ${err.message}`;
    }

    showToast(msg, 'error');
  } finally {
    setLoading($sendBtn, false);
  }
}

// ============================================================
// TRANSACTION HISTORY
// ============================================================
async function loadTransactionHistory() {
  if (!connectedPublicKey) return;

  try {
    const payments = await server
      .payments()
      .forAccount(connectedPublicKey)
      .order('desc')
      .limit(10)
      .call();

    if (!payments.records || payments.records.length === 0) {
      $historyList.innerHTML = `
        <div class="history__empty">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="40" height="40" opacity="0.3">
            <path d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <p>No transactions yet</p>
        </div>
      `;
      return;
    }

    $historyList.innerHTML = payments.records
      .filter((op) => ['payment', 'create_account'].includes(op.type))
      .map((op, i) => {
        const isSent =
          op.type === 'create_account'
            ? op.funder === connectedPublicKey
            : op.from === connectedPublicKey;

        const counterparty =
          op.type === 'create_account'
            ? isSent
              ? op.account
              : op.funder
            : isSent
              ? op.to
              : op.from;

        const amount =
          op.type === 'create_account' ? op.starting_balance : op.amount;

        const typeLabel = op.type === 'create_account'
          ? (isSent ? 'Account Created' : 'Account Funded')
          : (isSent ? 'Sent' : 'Received');

        const iconClass = op.type === 'create_account'
          ? 'history__icon--created'
          : isSent
            ? 'history__icon--sent'
            : 'history__icon--received';

        const amountClass = isSent
          ? 'history__amount--sent'
          : 'history__amount--received';

        const amountPrefix = isSent ? '-' : '+';

        const icon = op.type === 'create_account'
          ? '⚡'
          : isSent
            ? '↑'
            : '↓';

        return `
          <div class="history__item" style="animation-delay:${i * 0.05}s">
            <div class="history__icon ${iconClass}">
              <span style="font-size:1rem">${icon}</span>
            </div>
            <div class="history__details">
              <div class="history__type">${typeLabel}</div>
              <div class="history__address">${truncateAddress(counterparty)}</div>
            </div>
            <div class="history__right">
              <div class="history__amount ${amountClass}">${amountPrefix}${parseFloat(amount).toFixed(2)} XLM</div>
              <div class="history__date">${formatDate(op.created_at)}</div>
            </div>
          </div>
        `;
      })
      .join('');
  } catch (err) {
    if (err?.response?.status === 404) {
      // Account doesn't exist yet – show empty state
      return;
    }
    console.error('History load error:', err);
    showToast('Failed to load transaction history.', 'error');
  }
}

// ============================================================
// COPY ADDRESS
// ============================================================
async function copyAddress() {
  if (!connectedPublicKey) return;

  try {
    await navigator.clipboard.writeText(connectedPublicKey);
    showToast('Address copied to clipboard!', 'success');
  } catch {
    // Fallback
    const textArea = document.createElement('textarea');
    textArea.value = connectedPublicKey;
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
    showToast('Address copied to clipboard!', 'success');
  }
}

// ============================================================
// EVENT LISTENERS
// ============================================================
$connectBtn.addEventListener('click', connectWallet);
$welcomeConnectBtn.addEventListener('click', connectWallet);
$manualConnectBtn.addEventListener('click', connectManual);
$manualPubkeyInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); connectManual(); }
});
$disconnectBtn.addEventListener('click', disconnectWallet);
$copyAddressBtn.addEventListener('click', copyAddress);
$refreshBalanceBtn.addEventListener('click', loadBalance);
$fundBtn.addEventListener('click', fundWithFriendbot);
$paymentForm.addEventListener('submit', sendPayment);
$refreshHistoryBtn.addEventListener('click', loadTransactionHistory);

// ============================================================
// INITIALIZATION
// ============================================================
(async function init() {
  // Check if Freighter is already connected
  try {
    const { isConnected: connected } = await isConnected();
    if (connected) {
      const { isAllowed: allowed } = await isAllowed();
      if (allowed) {
        const { address: publicKey } = await getAddress();
        if (publicKey) {
          showDashboard(publicKey, false);
          await Promise.all([loadBalance(), loadTransactionHistory()]);
        }
      }
    }
  } catch (err) {
    // Freighter not available, that's fine – show welcome screen
    console.log('Freighter not detected on init:', err.message || err);
  }
})();
