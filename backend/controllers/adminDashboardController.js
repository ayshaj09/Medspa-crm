import mongoose from 'mongoose';
import { Deal, Invoice, PaymentTransaction, EmailLog } from '../models/index.js';

const TREND_MONTHS = 7;

function monthKey(year, month) {
  return `${year}-${month}`;
}

/**
 * GET /api/admin/dashboard/overview
 * Powers the Overview tab's KPI cards and revenue chart. Everything here is
 * computed live from real records (Deal/Invoice/PaymentTransaction/EmailLog)
 * - no mock data, no cached/precomputed aggregates (RevenueAnalyticsCache
 * exists in the schema but is unused; this app's data volume doesn't need
 * a caching layer yet).
 */
export async function getOverview(req, res, next) {
  try {
    const workspaceId = new mongoose.Types.ObjectId(req.workspaceId);

    const now = new Date();
    const months = [];
    for (let i = TREND_MONTHS - 1; i >= 0; i -= 1) {
      months.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
    }
    const rangeStart = months[0];

    const [
      totalRevenueAgg,
      activeLeads,
      totalDeals,
      wonDeals,
      totalSent,
      totalBounced,
      revenueByMonth,
      leadsByMonth,
    ] = await Promise.all([
      Invoice.aggregate([{ $match: { workspaceId } }, { $group: { _id: null, total: { $sum: '$amountPaid' } } }]),
      Deal.countDocuments({ workspaceId, isArchived: false, stage: { $nin: ['won', 'lost'] } }),
      Deal.countDocuments({ workspaceId }),
      Deal.countDocuments({ workspaceId, stage: 'won' }),
      EmailLog.countDocuments({ workspaceId }),
      EmailLog.countDocuments({ workspaceId, bounced: true }),
      PaymentTransaction.aggregate([
        { $match: { workspaceId, status: 'succeeded', transactionDate: { $gte: rangeStart } } },
        {
          $group: {
            _id: { y: { $year: '$transactionDate' }, m: { $month: '$transactionDate' } },
            total: { $sum: '$amountPaid' },
          },
        },
      ]),
      Deal.aggregate([
        { $match: { workspaceId, createdAt: { $gte: rangeStart } } },
        { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, count: { $sum: 1 } } },
      ]),
    ]);

    const totalRevenue = totalRevenueAgg[0]?.total || 0;
    const conversionRate = totalDeals > 0 ? Number(((wonDeals / totalDeals) * 100).toFixed(1)) : 0;
    const bouncedEmailRate = totalSent > 0 ? Number(((totalBounced / totalSent) * 100).toFixed(1)) : 0;

    const revenueMap = new Map(revenueByMonth.map((r) => [monthKey(r._id.y, r._id.m), r.total]));
    const leadsMap = new Map(leadsByMonth.map((r) => [monthKey(r._id.y, r._id.m), r.count]));

    const revenueTrend = months.map((d) => {
      const key = monthKey(d.getFullYear(), d.getMonth() + 1);
      return {
        month: d.toLocaleString('en-US', { month: 'short' }),
        revenue: revenueMap.get(key) || 0,
        newLeads: leadsMap.get(key) || 0,
      };
    });

    return res.json({
      totalRevenue,
      activeLeads,
      conversionRate,
      bouncedEmailRate,
      revenueTrend,
    });
  } catch (err) {
    return next(err);
  }
}

export default { getOverview };
