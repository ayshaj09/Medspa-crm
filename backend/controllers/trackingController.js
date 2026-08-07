import { EmailLog } from '../models/index.js';
import { handleStepOpened } from '../services/sequenceService.js';

// A well-known, valid 1x1 transparent GIF, base64-encoded.
const TRANSPARENT_GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64');

/**
 * GET /api/track/open/:trackingId (public, no auth - see server.js)
 * Recipients' email clients request this as an <img> tag when they render
 * the email, which is how "opened" gets recorded. Always responds with the
 * pixel even if trackingId doesn't match anything, so a stale/forwarded
 * email never shows a broken image or leaks whether a trackingId is valid.
 */
export async function handleTrackOpen(req, res) {
  const { trackingId } = req.params;

  EmailLog.findOneAndUpdate(
    { trackingId, opened: false },
    { $set: { opened: true, openedAt: new Date() } },
    { new: true }
  )
    .then((log) => {
      // Only sequence-step sends carry a sequenceId - campaign/follow-up
      // opens are unaffected by this.
      if (log?.sequenceId) return handleStepOpened(log);
    })
    .catch((err) => {
      console.error('[tracking] failed to record open:', err.message);
    });

  res.set({
    'Content-Type': 'image/gif',
    'Content-Length': TRANSPARENT_GIF.length,
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Pragma: 'no-cache',
    Expires: '0',
  });
  return res.status(200).end(TRANSPARENT_GIF);
}

export default { handleTrackOpen };
