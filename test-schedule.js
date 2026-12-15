// 猴哥护眼 - 计时逻辑单元测试（node test-schedule.js）
'use strict';

const assert = require('node:assert');
const {
  BREAK_INTERVAL_MS,
  NOTIFY_BEFORE_MS,
  BREAK_DURATION_MS,
  PAUSE_MS,
  formatRemaining,
  computeNextBreak,
  shouldNotify,
  shouldStartBreak,
  progress,
} = require('./schedule');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok - ' + name);
}

// 常量
check('每 30 分钟休息一次', () => assert.strictEqual(BREAK_INTERVAL_MS, 30 * 60 * 1000));
check('休息前 30 秒提醒', () => assert.strictEqual(NOTIFY_BEFORE_MS, 30 * 1000));
check('每次休息 30 秒', () => assert.strictEqual(BREAK_DURATION_MS, 30 * 1000));
check('暂停 1 小时', () => assert.strictEqual(PAUSE_MS, 60 * 60 * 1000));

// 倒计时格式化
check('formatRemaining: 30 分钟 -> 30:00', () => assert.strictEqual(formatRemaining(30 * 60 * 1000), '30:00'));
check('formatRemaining: 29 分 59 秒 -> 29:59', () => assert.strictEqual(formatRemaining(29 * 60 * 1000 + 59 * 1000), '29:59'));
check('formatRemaining: 30 秒 -> 00:30', () => assert.strictEqual(formatRemaining(30 * 1000), '00:30'));
check('formatRemaining: 1 秒 -> 00:01', () => assert.strictEqual(formatRemaining(1000), '00:01'));
check('formatRemaining: 0 -> 00:00', () => assert.strictEqual(formatRemaining(0), '00:00'));
check('formatRemaining: 负数按 0 算', () => assert.strictEqual(formatRemaining(-5000), '00:00'));
check('formatRemaining: 不足 1 秒按 1 秒算（向上取整）', () => assert.strictEqual(formatRemaining(500), '00:01'));

// 下一次休息时间
check('computeNextBreak: 现在 + 30 分钟', () => {
  const now = 1700000000000;
  assert.strictEqual(computeNextBreak(now, BREAK_INTERVAL_MS), now + 30 * 60 * 1000);
});

// 提醒时机
check('shouldNotify: 剩 30 秒整，提醒', () => assert.strictEqual(shouldNotify(0, 30 * 1000, NOTIFY_BEFORE_MS, false), true));
check('shouldNotify: 剩 31 秒，不提醒', () => assert.strictEqual(shouldNotify(0, 31 * 1000, NOTIFY_BEFORE_MS, false), false));
check('shouldNotify: 剩 10 秒，提醒', () => assert.strictEqual(shouldNotify(0, 10 * 1000, NOTIFY_BEFORE_MS, false), true));
check('shouldNotify: 已经提醒过，不重复提醒', () => assert.strictEqual(shouldNotify(0, 10 * 1000, NOTIFY_BEFORE_MS, true), false));
check('shouldNotify: 时间已到（剩 0 秒），不提醒、直接开始休息', () => assert.strictEqual(shouldNotify(0, 0, NOTIFY_BEFORE_MS, false), false));

// 开始休息时机
check('shouldStartBreak: 时间到，开始', () => assert.strictEqual(shouldStartBreak(1000, 1000), true));
check('shouldStartBreak: 超过时间，开始', () => assert.strictEqual(shouldStartBreak(1001, 1000), true));
check('shouldStartBreak: 没到时间，不开始', () => assert.strictEqual(shouldStartBreak(999, 1000), false));

// 进度条
check('progress: 一半', () => assert.strictEqual(progress(15000, 30000), 0.5));
check('progress: 开始是 0', () => assert.strictEqual(progress(0, 30000), 0));
check('progress: 结束是 1', () => assert.strictEqual(progress(30000, 30000), 1));
check('progress: 超过按 1 算', () => assert.strictEqual(progress(40000, 30000), 1));

console.log('\n全部通过：' + passed + ' 项');
