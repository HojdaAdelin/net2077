import test from 'node:test';
import assert from 'node:assert/strict';
import { questStatus, questActivity, examTracks, questionTracks } from './practiceQuests.js';

test('each track has two distinct tasks in range and progress expires at rollover', () => {
  for (const track of ['linux', 'network']) {
    for (let date = 1; date < 30; date++) {
      const now = new Date(Date.UTC(2026, 6, date));
      const status = questStatus(track, {}, now);
      assert.equal(new Set(status.tasks.map(task => task.metric)).size, 2);
      const history = { claimed: status.day };
      for (const task of status.tasks) {
        const [min, max] = { questions: [30, 50], tests: [2, 4], daily: [1, 1] }[task.metric];
        assert.ok(task.target >= min && task.target <= max);
        history[task.metric] = Array(task.target).fill(status.day);
        assert.deepEqual(questActivity([track], task.metric, now)[`practiceQuests.${track}.${task.metric}`], { $each: [status.day], $slice: -max });
      }
      assert.ok(questStatus(track, history, now).tasks.every(task => task.progress === task.target));
      const next = questStatus(track, history, status.resetAt);
      assert.ok(!next.claimed && next.tasks.every(task => task.progress === 0));
    }
  }
});

test('activity follows the question bank and exam category filters', () => {
  assert.deepEqual(questionTracks({ type: 'basic' }), ['linux']);
  assert.deepEqual(questionTracks({ type: 'all', tags: ['ARDUINO'] }), ['linux']);
  assert.deepEqual(questionTracks({ type: 'acadnet', tags: ['NETWORK'] }), ['network']);
  assert.deepEqual(examTracks({ description: 'Advanced NETWORK protocols' }), ['network']);
});
