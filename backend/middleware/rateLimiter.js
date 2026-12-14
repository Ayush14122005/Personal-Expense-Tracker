/**
 * Lightweight in-memory sliding-window rate limiter middleware.
 * Protects authentication and API endpoints from brute-force/abuse without external stores.
 */
function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = 'Too many requests, please try again later.',
  skipInTest = true,
} = {}) {
  const hits = new Map();

  // Periodic cleanup to avoid unbounded memory growth
  const cleanupInterval = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) hits.delete(key);
      else hits.set(key, fresh);
    }
  }, Math.min(windowMs, 60 * 1000));

  if (typeof cleanupInterval.unref === 'function') {
    cleanupInterval.unref();
  }

  return function rateLimiter(req, res, next) {
    if (skipInTest && process.env.NODE_ENV === 'test') {
      return next();
    }

    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (hits.get(clientIp) || []).filter((t) => t > cutoff);

    if (recent.length >= max) {
      const retryAfterSec = Math.ceil((recent[0] + windowMs - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retryAfterSec)));
      return res.status(429).json({
        success: false,
        message,
      });
    }

    recent.push(now);
    hits.set(clientIp, recent);
    return next();
  };
}

module.exports = {
  createRateLimiter,
};
