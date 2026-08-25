// routes/wallet.js
const express = require('express');
const walletService = require('../services/walletService');

const router = express.Router();

// POST /wallet/instant-payout
// Header required: Idempotency-Key
router.post('/instant-payout', (req, res) => {
  const idempotencyKey = req.header('Idempotency-Key');
  if (!idempotencyKey) {
    return res.status(400).json({ error: 'Idempotency-Key header is required' });
  }

  const { amountCents, currency = 'USD', destinationType, destinationRef } = req.body;

  if (!amountCents || amountCents < 100) {
    return res.status(400).json({ error: 'amountCents must be at least 100' });
  }
  if (!['bank_account', 'mobile_money', 'card'].includes(destinationType)) {
    return res.status(400).json({ error: 'invalid destinationType' });
  }
  if (!destinationRef) {
    return res.status(400).json({ error: 'destinationRef is required' });
  }

  // requireAuth (mounted in server.js) has already verified the JWT and
  // set req.user.id. Device-signature verification (the X-Device-Signature
  // header from api-contracts.yaml) is still a TODO — that's a second,
  // separate factor on top of this JWT check, for payout-specific step-up
  // auth, and needs Android Keystore / iOS Secure Enclave integration on
  // the frontend before it can be checked here.
  const driverId = req.user.id;

  // Replayed request with the same key -> return the original result,
  // don't process the payout twice.
  const existing = walletService.findByIdempotencyKey(idempotencyKey);
  if (existing) {
    return res.status(202).json(existing);
  }

  const balance = walletService.getAvailableBalanceCents(driverId);
  if (amountCents > balance) {
    return res.status(422).json({ error: 'Insufficient balance' });
  }

  const payout = walletService.createInstantPayout(
    driverId,
    { amountCents, currency, destinationType, destinationRef },
    idempotencyKey,
  );

  res.status(202).json(payout);
});

module.exports = router;