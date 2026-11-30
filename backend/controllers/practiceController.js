import Question from '../models/Question.js';
import Exam from '../models/Exam.js';
import User from '../models/User.js';
import NetworkProblem from '../models/NetworkProblem.js';
import { tracks, examTracks, questStatus } from '../utils/practiceQuests.js';
import { syncQuizLevel } from './quizAttemptController.js';

export async function practiceSummary(req, res) {
  const { track } = req.params;
  if (!tracks.includes(track)) return res.sendStatus(404);
  try {
    const tag = track.toUpperCase();
    const [user, questions, exams, labs] = await Promise.all([
      req.userId && User.findById(req.userId).select('solvedQuestions solvedNetworkProblems practiceQuests').lean(),
      Question.find({ $or: [{ type: 'acadnet' }, { tags: tag }, ...(track === 'linux' ? [{ type: 'basic' }, { tags: 'ARDUINO' }] : [])] }).select('type tags').lean(),
      Exam.find().select('title tag description').lean(),
      track === 'network' ? NetworkProblem.find({ published: true }).select('_id').lean() : [],
    ]);
    const solved = new Set(user?.solvedQuestions?.map(String));
    const completedLabs = new Set(user?.solvedNetworkProblems?.map(String));
    const groups = { questions: [], acadnet: [], ...(track === 'linux' && { basic: [], arduino: [] }) };
    const unique = new Set();
    for (const q of questions) {
      const keys = [];
      if (q.type === 'all' && q.tags.includes(tag)) keys.push('questions');
      if (q.type === 'acadnet') keys.push('acadnet');
      if (track === 'linux' && q.type === 'basic') keys.push('basic');
      if (track === 'linux' && q.type === 'all' && q.tags.includes('ARDUINO')) keys.push('arduino');
      for (const key of keys) groups[key].push(String(q._id));
      if (keys.length) unique.add(String(q._id));
    }
    const counts = ids => ({ total: ids.length, solved: ids.filter(id => solved.has(id)).length });
    res.json({ groups: Object.fromEntries(Object.entries(groups).map(([key, ids]) => [key, counts(ids)])),
      overall: counts([...unique]), tests: exams.filter(exam => examTracks(exam).includes(track)).length,
      labs: { total: labs.length, solved: labs.filter(lab => completedLabs.has(String(lab._id))).length },
      quests: questStatus(track, user?.practiceQuests?.[track]) });
  } catch { res.status(500).json({ message: 'Unable to load practice progress.' }); }
}

export async function claimPracticeQuests(req, res) {
  const { track } = req.params;
  if (!tracks.includes(track)) return res.sendStatus(404);
  try {
    const user = await User.findById(req.userId).select('practiceQuests').lean();
    if (!user) return res.sendStatus(404);
    const status = questStatus(track, user.practiceQuests?.[track]);
    if (!status.tasks.every(task => task.progress === task.target)) return res.sendStatus(409);
    const key = `practiceQuests.${track}.claimed`;
    await User.updateOne({ _id: user._id, $or: [{ [key]: { $exists: false } }, { [key]: { $lt: status.day } }] },
      { $set: { [key]: status.day }, $inc: { xp: status.reward } });
    await syncQuizLevel(user._id);
    res.json(await User.findById(user._id).select('xp level').lean());
  } catch { res.status(500).json({ message: 'Unable to claim the quest reward.' }); }
}
