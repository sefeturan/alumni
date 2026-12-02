const crypto = require('crypto');

const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes
const resetTokens = new Map();

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function pruneExpiredTokens() {
  const now = Date.now();
  for (const [hash, record] of resetTokens.entries()) {
    if (record.used || record.expiresAt <= now) {
      resetTokens.delete(hash);
    }
  }
}

/**
 * Generates a single-use password reset token for the given user.
 * Only the SHA-256 hash is kept in memory.
 */
function createResetToken(user) {
  pruneExpiredTokens();
  const userId = String(user.id);

  // Invalidate previous active tokens for the same user
  for (const [hash, record] of resetTokens.entries()) {
    if (record.userId === userId) {
      resetTokens.delete(hash);
    }
  }

  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const expiresAt = Date.now() + RESET_TTL_MS;

  resetTokens.set(tokenHash, {
    userId,
    email: String(user.email || '').toLowerCase(),
    expiresAt,
    used: false
  });

  return {
    token,
    expiresAt,
    ttlMinutes: Math.round(RESET_TTL_MS / 60000)
  };
}

/**
 * Verifies a reset token without consuming it.
 */
function verifyResetToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const record = resetTokens.get(hashToken(rawToken.trim()));
  if (!record || record.used || record.expiresAt <= Date.now()) {
    return null;
  }
  return { userId: record.userId, email: record.email, expiresAt: record.expiresAt };
}

/**
 * Verifies and consumes a reset token (single-use).
 */
function consumeResetToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const tokenHash = hashToken(rawToken.trim());
  const record = resetTokens.get(tokenHash);
  if (!record || record.used || record.expiresAt <= Date.now()) {
    return null;
  }
  record.used = true;
  resetTokens.delete(tokenHash);
  return { userId: record.userId, email: record.email };
}

module.exports = {
  createResetToken,
  verifyResetToken,
  consumeResetToken
};
