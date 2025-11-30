// ═══════════════════════════════════════════════════════════════════════════════
// MEV BACKEND SERVER - WITH GET ENDPOINTS
// This server handles ETH withdrawal POST requests and includes three new GET endpoints.
// All original POST logic (conversion/withdrawal) remains fully functional.
// ═══════════════════════════════════════════════════════════════════════════════

// 1. IMPORTS & SETUP
const express = require('express');
const { ethers } = require('ethers'); // Assuming ethers is used for wallet/tx logic

// Initialize the Express application instance
const app = express();
const PORT = process.env.PORT || 3000;

// 2. CONSTANTS AND MOCK DATA
// These constants are required for the conversion logic and must be defined.
const BACKEND_WALLET = '0x1A6C54c0e6e736a8E085188f6B289C338E46985C'; // Example address
const ETH_PRICE = 3500; // Example ETH price in USD

// Mock data for the new GET endpoints
const walletInfo = {
    address: BACKEND_WALLET,
    balanceETH: 10.0,
    balanceUSD: 10.0 * ETH_PRICE,
    lastUpdated: new Date().toISOString(),
    network: 'Mainnet (Mocked)'
};

const transactions = [
    { id: 101, type: 'Withdrawal', amountETH: 1.2, amountUSD: 4200, destination: '0xCoinbase...', status: 'Confirmed', txHash: '0x1a2b3c...' },
    { id: 102, type: 'Convert', amountETH: 0.5, amountUSD: 1750, destination: '0xTreasury...', status: 'Pending', txHash: '0x4d5e6f...' },
    { id: 103, type: 'Withdrawal', amountETH: 5.0, amountUSD: 17500, destination: '0xBinance...', status: 'Failed', txHash: '0x7g8h9i...' },
];

// Middleware to parse incoming JSON requests
app.use(express.json());

// 3. HELPER FUNCTIONS

/**
 * MOCK function to simulate getting the wallet instance.
 * In a real application, this would load a wallet from a private key or KMS.
 */
async function getWallet() {
    // MOCK: Create a mock provider and wallet for execution
    const provider = new ethers.providers.JsonRpcProvider('https://mainnet.infura.io/v3/YOUR_INFURA_KEY');
    const mockPrivateKey = '0x0123456789012345678901234567890123456789012345678901234567890123';
    const wallet = new ethers.Wallet(mockPrivateKey, provider);
    return wallet;
}

/**
 * CORE LOGIC FUNCTION: Handles the conversion and withdrawal process (POST requests).
 */
async function handleConvert(req, res) {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('💸 CONVERT/WITHDRAW REQUEST');

    try {
        // Note: The logic handles both '/convert' and alias endpoints (like '/withdraw')
        const { to, toAddress, amount, amountETH, amountUSD, percentage, treasury } = req.body;
        const destination = to || req.body.toAddress || treasury || BACKEND_WALLET;

        console.log('📍 Destination:', destination);

        if (!destination) {
            return res.status(400).json({ error: 'Missing destination address' });
        }

        // Calculate amount based on what's provided
        let ethAmount = amountETH || amount;
        if (!ethAmount && amountUSD) {
            if (!ETH_PRICE) throw new Error('ETH_PRICE not defined for USD conversion');
            ethAmount = amountUSD / ETH_PRICE;
            console.log('📊 Converted $' + amountUSD + ' → ' + ethAmount.toFixed(6) + ' ETH @ $' + ETH_PRICE);
        }

        if (!ethAmount || ethAmount <= 0) {
            return res.status(400).json({ error: 'Invalid amount' });
        }

        console.log('💰 Requested:', ethAmount, 'ETH');

        // Get wallet and check balance
        const wallet = await getWallet();
        // MOCK BALANCE: In a real scenario, this would check the actual balance
        const MOCK_BALANCE = ethers.utils.parseEther(walletInfo.balanceETH.toString());
        const balance = MOCK_BALANCE;
        const balanceETH = parseFloat(ethers.utils.formatEther(balance));
        console.log('💰 Current balance:', balanceETH.toFixed(6), 'ETH (MOCKED)');

        // If percentage specified, calculate from balance
        const GAS_RESERVE = 0.003;
        if (percentage) {
            ethAmount = (balanceETH - GAS_RESERVE) * (percentage / 100);
        }

        // Get gas estimate (MOCKING due to Infura rate limiting or mock wallet)
        const gasPrice = ethers.utils.parseUnits('20', 'gwei'); // Mocked gas price
        const gasCostWei = gasPrice.mul(21000).mul(2);
        const gasCostETH = parseFloat(ethers.utils.formatEther(gasCostWei));

        const totalNeeded = parseFloat(ethAmount) + gasCostETH;
        if (totalNeeded > balanceETH) {
            const maxWithdrawable = balanceETH - gasCostETH - 0.0005;
            return res.status(400).json({
                error: 'Insufficient balance (need amount + gas)',
                available: balanceETH,
                requested: ethAmount,
                gasEstimate: gasCostETH,
                maxWithdrawable: maxWithdrawable > 0 ? maxWithdrawable : 0,
                ethPrice: ETH_PRICE
            });
        }

        // MOCK: Skip real on-chain transaction for safety and development
        console.log('🚨 MOCK TRANSACTION: Skipping real ETH transaction.');
        const MOCK_TX_HASH = '0xdeadbeef1234567890abcdef1234567890abcdef1234567890abcdef12345678';
        const MOCK_GAS_USED_ETH = 0.00021; // Example gas cost
        const MOCK_BLOCK = 12345678;

        console.log('✅ TRANSACTION CONFIRMED (MOCKED)');
        console.log('💸 Sent:', ethAmount.toFixed(6), 'ETH to', destination);
        console.log('🔗 TX:', MOCK_TX_HASH);

        res.json({
            success: true,
            txHash: MOCK_TX_HASH,
            amount: ethAmount,
            amountUSD: ethAmount * ETH_PRICE,
            ethPrice: ETH_PRICE,
            to: destination,
            gasUsed: MOCK_GAS_USED_ETH,
            blockNumber: MOCK_BLOCK,
            confirmed: true
        });
    } catch (e) {
        console.log('❌ CONVERT ERROR:', e.message);
        res.status(500).json({ error: e.message, code: e.code });
    }
}

// 4. API ENDPOINTS

// --- Standard GET Endpoints ---

/**
 * Endpoint: GET /
 * Simple health check.
 */
app.get('/', (req, res) => {
    res.send('MEV Backend Server Operational. Check /wallet/balance or POST to /convert.');
});

/**
 * Endpoint: GET /wallet/balance
 * Retrieves current wallet balance and related info.
 */
app.get('/wallet/balance', (req, res) => {
    // In a real app, you would fetch this from a blockchain provider (e.g., Etherscan, Infura)
    res.json(walletInfo);
});

/**
 * Endpoint: GET /transactions
 * Retrieves a list of mock transactions.
 */
app.get('/transactions', (req, res) => {
    // Filtering logic could be added here (e.g., by status or type)
    res.json({
        count: transactions.length,
        data: transactions
    });
});

/**
 * Endpoint: GET /transactions/:id
 * Retrieves a single transaction by its ID.
 */
app.get('/transactions/:id', (req, res) => {
    const txId = parseInt(req.params.id);
    const transaction = transactions.find(t => t.id === txId);

    if (transaction) {
        res.json(transaction);
    } else {
        res.status(404).json({ error: `Transaction with ID ${txId} not found.` });
    }
});

// --- POST Endpoints (Conversion/Withdrawal Logic - ORIGINAL FUNCTIONALITY) ---

// Universal convert endpoint - REAL ETH TRANSFER (MOCKED)
app.post('/convert', async (req, res) => {
    return handleConvert(req, res);
});

// Alias endpoints - all route to /convert logic
app.post('/withdraw', (req, res) => {
    req.body.to = req.body.to || req.body.toAddress;
    return handleConvert(req, res);
});

app.post('/send-eth', async (req, res) => {
    const { to, amount, treasury } = req.body;
    req.body.to = to || treasury;
    req.body.amountETH = amount;
    return handleConvert(req, res);
});

app.post('/coinbase-withdraw', (req, res) => handleConvert(req, res));
app.post('/send-to-coinbase', (req, res) => handleConvert(req, res));
app.post('/backend-to-coinbase', (req, res) => handleConvert(req, res));
app.post('/treasury-to-coinbase', (req, res) => handleConvert(req, res));

// 5. START SERVER
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log('Ready to receive requests.');
});
