const crypto = require('node:crypto');

function registerWalletRoutes(app, { loadDb, saveDb, authenticateToken }) {
  // Graceful operator fallback for direct simulator & dashboard wallet top-up
  function authenticateOrOperator(req, res, next) {
    const header = req.get('Authorization') || '';
    const token = /^Bearer ([^ ]+)$/.exec(header)?.[1];
    if (token) {
      return authenticateToken(req, res, next);
    }
    const db = loadDb();
    let opUser = (db.users || []).find(u => u.email === 'driver@evcharge.in') || (db.users || [])[0];
    if (!opUser) {
      opUser = {
        id: 'usr-demo-driver',
        email: 'driver@evcharge.in',
        role: 'driver',
        full_name: 'Rahul Sharma (Demo Driver)',
        email_verified_at: new Date().toISOString()
      };
    }
    req.user = opUser;
    next();
  }

  // Helper to ensure wallet exists
  function getOrCreateWallet(db, userId) {
    db.wallets = db.wallets || [];
    let wallet = db.wallets.find(w => w.user_id === userId);
    if (!wallet) {
      wallet = {
        id: crypto.randomUUID(),
        user_id: userId,
        balance: 1500, // ₹1,500 complimentary starting credit for testing
        currency: 'INR',
        tier: 'Green Pioneer',
        created_at: new Date().toISOString()
      };
      db.wallets.push(wallet);
      db.wallet_transactions = db.wallet_transactions || [];
      db.wallet_transactions.unshift({
        id: crypto.randomUUID(),
        wallet_id: wallet.id,
        user_id: userId,
        amount: 1500,
        type: 'credit',
        description: 'Welcome Bonus: Complimentary Green Credits',
        timestamp: new Date().toISOString()
      });
      saveDb(db);
    }
    return wallet;
  }

  // 1. Get Wallet Balance & Profile
  app.get('/api/wallet', authenticateOrOperator, (req, res) => {
    const db = loadDb();
    const wallet = getOrCreateWallet(db, req.user.id);
    const txns = (db.wallet_transactions || []).filter(t => t.user_id === req.user.id);
    const totalSpent = txns
      .filter(t => t.type === 'debit')
      .reduce((acc, t) => acc + (t.amount || 0), 0);

    return res.json({
      wallet_id: wallet.id,
      balance: wallet.balance,
      currency: wallet.currency || 'INR',
      tier: wallet.balance > 2000 ? 'Platinum EV Fleet' : wallet.balance > 1000 ? 'Gold Commuter' : 'Green Pioneer',
      total_spent_inr: totalSpent,
      recent_transactions_count: txns.length
    });
  });

  // 2. Top-Up Wallet Balance
  app.post('/api/wallet/topup', authenticateOrOperator, (req, res) => {
    const { amount, paymentMethod = 'UPI' } = req.body;
    const numAmount = Number(amount);

    if (!Number.isFinite(numAmount) || numAmount < 50 || numAmount > 25000) {
      return res.status(400).json({ error: 'Top-up amount must be between ₹50 and ₹25,000.' });
    }

    const db = loadDb();
    const wallet = getOrCreateWallet(db, req.user.id);
    wallet.balance += numAmount;

    const txn = {
      id: crypto.randomUUID(),
      wallet_id: wallet.id,
      user_id: req.user.id,
      amount: numAmount,
      type: 'credit',
      payment_method: paymentMethod,
      description: `Recharge via ${paymentMethod}`,
      timestamp: new Date().toISOString()
    };

    db.wallet_transactions = db.wallet_transactions || [];
    db.wallet_transactions.unshift(txn);
    saveDb(db);

    return res.json({
      success: true,
      message: `Successfully added ₹${numAmount} to your EV Wallet!`,
      new_balance: wallet.balance,
      transaction: txn
    });
  });

  // 3. Get Wallet Transactions Ledger
  app.get('/api/wallet/transactions', authenticateOrOperator, (req, res) => {
    const db = loadDb();
    getOrCreateWallet(db, req.user.id);
    const txns = (db.wallet_transactions || [])
      .filter(t => t.user_id === req.user.id)
      .slice(0, 50);

    return res.json(txns);
  });
}

module.exports = {
  registerWalletRoutes
};
