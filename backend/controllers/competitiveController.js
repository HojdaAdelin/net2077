import User from '../models/User.js';
import CompetitivePeriod from '../models/CompetitivePeriod.js';
import InboxMessage from '../models/InboxMessage.js';
import { trackSeasonPassXP } from './seasonPassController.js';

const goldRewards = [100, 90, 80, 60, 60];
const rankEmojis = ['\u{1F947}', '\u{1F948}', '\u{1F949}', '\u{1F3C5}', '\u{1F3C5}'];
const activePeriodQuery = { isActive: true };
const rankedUsersQuery = { 'competitiveStats.currentPeriodXP': { $gt: 0 } };
const rankOrder = { 'competitiveStats.currentPeriodXP': -1, _id: 1 };

const getNextResetTime = (now) => {
  const nextReset = new Date(now);
  nextReset.setHours(19, 0, 0, 0);
  if (now >= nextReset) nextReset.setDate(nextReset.getDate() + 1);
  return nextReset;
};

const needsReset = (period, now = new Date()) => period.rewardsDistributed || now >= period.endDate;

export const initializeCompetitiveSystem = async () => {
  const latest = await CompetitivePeriod.findOne().sort({ periodNumber: -1 });
  if (latest?.isActive) return latest;

  const now = new Date();
  const endDate = getNextResetTime(now);
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - 1);

  return CompetitivePeriod.findOneAndUpdate(
    { periodNumber: (latest?.periodNumber ?? 0) + 1 },
    { $setOnInsert: { startDate, endDate, isActive: true, createdAt: now, updatedAt: now } },
    { upsert: true, new: true, timestamps: false }
  );
};

async function resetPeriod(period, force) {
  return CompetitivePeriod.db.transaction(async session => {
    const current = await CompetitivePeriod.findOne({ _id: period._id, ...activePeriodQuery }).session(session);
    if (!current) return CompetitivePeriod.findOne(activePeriodQuery).session(session);

    const now = new Date();
    if (!force && !needsReset(current, now)) return current;
    const endDate = force && current.endDate > now ? now : current.endDate;
    await CompetitivePeriod.updateOne({ _id: current._id }, {
      $set: { isActive: false, endDate }
    }, { session });

    if (current.rewardsDistributed) {
      // The old reset marked this before paying the winners. Preserve existing
      // payouts and carry any XP still recorded into the new period.
      console.warn(`[Competitive] Recovering interrupted legacy reset for season #${current.periodNumber}`);
    } else {
      const winners = (await User.find(rankedUsersQuery).sort(rankOrder).limit(goldRewards.length)
        .select('username competitiveStats.currentPeriodXP').session(session)).map((user, index) => ({
        userId: user._id,
        username: user.username,
        xpEarned: user.competitiveStats.currentPeriodXP,
        rank: index + 1,
        goldAwarded: goldRewards[index]
      }));

      if (winners.length) {
        await User.bulkWrite(winners.map(({ userId, rank, goldAwarded }) => ({
          updateOne: {
            filter: { _id: userId },
            update: {
              $inc: { gold: goldAwarded, 'competitiveStats.totalGoldEarned': goldAwarded },
              $set: { 'competitiveStats.lastPeriodRank': rank }
            }
          }
        })), { session });
        await InboxMessage.insertMany(winners.map(({ userId, username, rank, goldAwarded }) => ({
          recipientId: userId,
          recipientUsername: username,
          sender: 'NET2077 System',
          title: `${rankEmojis[rank - 1]} Competitive Season #${current.periodNumber} - Rank ${rank}`,
          description: `Congratulations! You finished Rank ${rank} in Competitive Season #${current.periodNumber}!\n\nReward: ${goldAwarded} Gold\n\nYour gold has been added to your account.`
        })), { session });
      }

      await User.updateMany(rankedUsersQuery, { $set: { 'competitiveStats.currentPeriodXP': 0 } }, { session });
      await CompetitivePeriod.updateOne({ _id: current._id }, {
        $set: { winners, rewardsDistributed: true }
      }, { session });
    }

    const [next] = await CompetitivePeriod.create([{
      periodNumber: current.periodNumber + 1,
      startDate: endDate,
      endDate: getNextResetTime(now),
      isActive: true
    }], { session });
    return next;
  });
}

export const checkAndResetPeriod = async () => {
  const period = await CompetitivePeriod.findOne(activePeriodQuery) ?? await initializeCompetitiveSystem();
  return needsReset(period) ? resetPeriod(period, false) : period;
};

export const getCompetitiveLeaderboard = async (req, res) => {
  try {
    const activePeriod = await checkAndResetPeriod();

    const topUsers = await User.find(rankedUsersQuery)
      .sort(rankOrder)
      .limit(goldRewards.length)
      .select('username level competitiveStats.currentPeriodXP frames nameEffects');

    const leaderboard = topUsers.map((user, index) => ({
      rank: index + 1,
      username: user.username,
      level: user.level,
      xpEarned: user.competitiveStats.currentPeriodXP,
      goldReward: goldRewards[index],
      activeFrame: user.frames?.active ?? null,
      activeNameEffect: user.nameEffects?.active ?? null,
    }));

    const timeRemaining = activePeriod.endDate - Date.now();

    res.json({
      leaderboard,
      periodNumber: activePeriod.periodNumber,
      endDate: activePeriod.endDate,
      timeRemaining: Math.max(0, timeRemaining)
    });
  } catch (error) {
    console.error('[Competitive] Error getting leaderboard:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getOldPeriodsCount = async (req, res) => {
  try {
    const activePeriod = await CompetitivePeriod.findOne({ isActive: true });
    const excludeIds = activePeriod ? [activePeriod._id] : [];

    // Keep the 2 most recent inactive periods — find their IDs to exclude
    const recentInactive = await CompetitivePeriod.find({ _id: { $nin: excludeIds } })
      .sort({ periodNumber: -1 })
      .limit(2)
      .select('_id periodNumber');
    recentInactive.forEach(p => excludeIds.push(p._id));

    const deletable = await CompetitivePeriod.find({ _id: { $nin: excludeIds } })
      .sort({ periodNumber: 1 })
      .select('periodNumber');

    const count = deletable.length;
    res.json({
      success: true,
      count,
      oldestPeriod: count > 0 ? deletable[0].periodNumber : null,
      newestOldPeriod: count > 0 ? deletable[count - 1].periodNumber : null,
      keptPeriods: recentInactive.map(p => p.periodNumber),
    });
  } catch (error) {
    console.error('[Competitive] Error counting old periods:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Root: delete old competitive periods, keeping the active + last 2 inactive
export const clearOldPeriods = async (req, res) => {
  try {
    const activePeriod = await CompetitivePeriod.findOne({ isActive: true });
    const excludeIds = activePeriod ? [activePeriod._id] : [];

    const recentInactive = await CompetitivePeriod.find({ _id: { $nin: excludeIds } })
      .sort({ periodNumber: -1 })
      .limit(2)
      .select('_id');
    recentInactive.forEach(p => excludeIds.push(p._id));

    const result = await CompetitivePeriod.deleteMany({ isActive: false, _id: { $nin: excludeIds } });
    res.json({ success: true, deleted: result.deletedCount });
  } catch (error) {
    console.error('[Competitive] Error clearing old periods:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const triggerCompetitiveReset = async (req, res) => {
  try {
    const activePeriod = await CompetitivePeriod.findOne(activePeriodQuery) ?? await initializeCompetitiveSystem();
    const expectedPeriod = req.body?.periodNumber;
    if (expectedPeriod != null && expectedPeriod !== activePeriod.periodNumber) {
      return res.status(409).json({ message: `Season #${activePeriod.periodNumber} is already active. Refresh the season before triggering another reset.` });
    }

    const next = await resetPeriod(activePeriod, true);
    res.json({
      success: true,
      periodNumber: next.periodNumber,
      message: `Season #${activePeriod.periodNumber} closed. Season #${next.periodNumber} is active.`
    });
  } catch (error) {
    console.error('[Competitive] Error triggering reset:', error);
    res.status(500).json({ message: 'Competitive reset failed. Try again.' });
  }
};

export const trackCompetitiveXP = async (userId, xpGained) => {
  try {
    await checkAndResetPeriod().catch(error => {
      console.error('[Competitive] Reset failed while tracking XP:', error);
    });
    const result = await User.updateOne({ _id: userId }, {
      $inc: { 'competitiveStats.currentPeriodXP': xpGained }
    });
    if (result.matchedCount) await trackSeasonPassXP(userId, xpGained);
  } catch (error) {
    console.error('[Competitive] Error tracking XP:', error);
  }
};
