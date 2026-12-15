// 猴哥护眼 - 纯计时逻辑（不依赖 Electron，可用 node 单独测试）

const BREAK_INTERVAL_MS = 20 * 60 * 1000; // 每 20 分钟休息一次，20-20-20 法则
const NOTIFY_BEFORE_MS = 30 * 1000; // 休息前 30 秒提醒
const BREAK_DURATION_MS = 20 * 1000; // 每次休息 20 秒，看向约 6 米外
const PAUSE_MS = 60 * 60 * 1000; // 暂停 1 小时

// 毫秒 -> "MM:SS"，不足 0 按 0 算
function formatRemaining(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

// 下一次休息时间 = 现在 + 20 分钟
function computeNextBreak(nowMs, intervalMs) {
  return nowMs + intervalMs;
}

// 是否到了该发“30 秒后休息”提醒的时候
function shouldNotify(nowMs, nextBreakAtMs, notifyBeforeMs, alreadyNotified) {
  if (alreadyNotified) return false;
  const remaining = nextBreakAtMs - nowMs;
  return remaining <= notifyBeforeMs && remaining > 0;
}

// 是否到了开始休息的时候
function shouldStartBreak(nowMs, nextBreakAtMs) {
  return nowMs >= nextBreakAtMs;
}

// 休息进度 0..1
function progress(elapsedMs, totalMs) {
  if (totalMs <= 0) return 1;
  return Math.min(1, Math.max(0, elapsedMs / totalMs));
}

module.exports = {
  BREAK_INTERVAL_MS,
  NOTIFY_BEFORE_MS,
  BREAK_DURATION_MS,
  PAUSE_MS,
  formatRemaining,
  computeNextBreak,
  shouldNotify,
  shouldStartBreak,
  progress,
};
