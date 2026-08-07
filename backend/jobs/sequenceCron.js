import cron from 'node-cron';
import { runSequenceTick } from '../services/sequenceService.js';

/**
 * Runs every 15 minutes, checking every workspace's active sequence
 * enrollments for a due step. Steps naturally space out across ticks by
 * their absolute scheduledAt - a 15-minute grain is plenty for delayHours
 * granularity drips (see MarketingSequence step schema).
 */
export function startSequenceCron() {
  cron.schedule('*/15 * * * *', async () => {
    try {
      const result = await runSequenceTick();
      if (result.processed) {
        console.log(`[sequence-cron] processed ${result.processed} due enrollment(s)`);
      }
    } catch (err) {
      console.error('[sequence-cron] run failed:', err);
    }
  });
}

export default { startSequenceCron };
