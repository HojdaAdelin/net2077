import { createHash } from 'node:crypto';
import { networkDailyPeriod } from './networkLabDaily.js';

const limits = { questions: 50, tests: 4, daily: 1 };
export const tracks = ['linux', 'network'];

export function examTracks(exam) {
  return tracks.filter(track => [exam.title, exam.description, exam.tag].some(value => value?.toLowerCase().includes(track)));
}

export function questionTracks(question) {
  return tracks.filter(track => question.tags?.includes(track.toUpperCase()) ||
    (track === 'linux' && (question.type === 'basic' || question.tags?.includes('ARDUINO'))));
}

export function questActivity(categories, metric, now) {
  const { day } = networkDailyPeriod(now);
  return Object.fromEntries(categories.map(track => [
    `practiceQuests.${track}.${metric}`, { $each: [day], $slice: -limits[metric] }
  ]));
}

export function questStatus(track, state = {}, now) {
  const { day, resetAt } = networkDailyPeriod(now);
  const seed = createHash('sha256').update(`practice:${track}:${day}`).digest();
  const tasks = [
    { metric: 'questions', target: 30 + seed[1] % 21, label: 'Solve new questions' },
    { metric: 'tests', target: 2 + seed[2] % 3, label: 'Finish tests' },
    { metric: 'daily', target: 1, label: 'Complete a daily challenge' },
  ].filter((_, i) => i !== seed[0] % 3).map(task => ({
    ...task, progress: Math.min(task.target, (state[task.metric] || []).filter(value => value === day).length)
  }));
  return { day, resetAt, tasks, claimed: state.claimed === day, reward: 50 };
}
