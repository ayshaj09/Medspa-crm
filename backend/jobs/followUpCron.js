import cron from 'node-cron';
import { runFollowUpJob } from '../services/campaignService.js';

/**
 * Runs once a day at 9am server time. Kept as a single scheduled task
 * rather than per-workspace jobs since runFollowUpJob() already scans
 * across all workspaces in one query.
 */
export function startFollowUpCron() {
  cron.schedule('0 9 * * *', async () => {
    try {
      const result = await runFollowUpJob();
      console.log(`[followup-cron] checked ${result.candidates} unopened email(s), sent ${result.sent} follow-up(s)`);
    } catch (err) {
      console.error('[followup-cron] run failed:', err);
    }
  });
}

export default { startFollowUpCron };
