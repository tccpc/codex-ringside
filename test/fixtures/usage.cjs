'use strict';
const { rangesFor, summarizeUsage } = require('../../src/usage.cjs');

// Keep the popover fixture on the production aggregation/price path.
function usageFixture(count = 5) {
  const now = new Date(2026, 11, 12, 17, 0).getTime();
  const hour = 3600000;
  const ranges = rangesFor({ rateLimits: {
    primary: { usedPercent: 20, windowDurationMins: 300, resetsAt: (now + hour) / 1000 },
    secondary: { usedPercent: 58, windowDurationMins: 10080, resetsAt: (now + 5 * 24 * hour) / 1000 }
  } }, now);
  const labels = ['优化侧栏项目分组', '导出每周数据报告', '修复移动端布局', '更新接口文档', '检查测试覆盖率'];
  const names = new Map();
  const sessions = Array.from({ length: count }, (_, index) => {
    const id = String(index);
    names.set(id, labels[index] || `模拟任务 ${index}`);
    const event = (hours, model) => ({
      model, at: now - hours * hour, input: Math.round(220000 / (index + 1)), cached: Math.min(32000, Math.round(200000 / (index + 1))),
      output: 2380, reasoning: 1600
    });
    return { id, accountId: 'sample', events: [
      { ...event(index, index === 4 ? 'unlisted' : index % 2 ? 'gpt-6.2-sol' : 'gpt-6.3-astra'),
        serviceTier: ['fast', 'ultrafast'][index] },
      event(26, 'gpt-5.4'), event(80, 'gpt-5.4')
    ] };
  });
  return summarizeUsage({ sessions, partial: false }, names, 'sample', ranges, now);
}
module.exports = { usageFixture };
