'use strict';

/**
 * serviceWindow.js
 *
 * Reusable helper to check whether a WhatsApp conversation is still inside
 * the 24-hour customer service window (Meta/WhatsApp Business policy).
 *
 * No external dependencies. CommonJS module.
 */

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

/**
 * Returns true when the last inbound message was received within the last
 * 24 hours (inclusive). Future timestamps are also considered within window.
 *
 * @param {Date|string|number|null|undefined} lastInboundAt - Timestamp of the
 *   last inbound customer message. Accepts Date, ISO string, or epoch ms.
 * @param {Date} [now=new Date()] - Reference "now" (for testability).
 * @returns {boolean}
 */
function isWithinServiceWindow(lastInboundAt, now = new Date()) {
  // Rule 1: missing/null/undefined => false
  if (lastInboundAt === null || lastInboundAt === undefined) {
    return false;
  }

  // Rule 2: convert to Date
  const last = lastInboundAt instanceof Date
    ? lastInboundAt
    : new Date(lastInboundAt);

  // Rule 3: invalid date => false
  if (Number.isNaN(last.getTime())) {
    return false;
  }

  const reference = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(reference.getTime())) {
    return false;
  }

  const diffMs = reference.getTime() - last.getTime();

  // Rule 5: future timestamps (diffMs < 0) are treated as within window
  if (diffMs < 0) {
    return true;
  }

  // Rule 4: within window only when delta <= 24h
  return diffMs <= TWENTY_FOUR_HOURS_MS;
}

module.exports = { isWithinServiceWindow, TWENTY_FOUR_HOURS_MS };
