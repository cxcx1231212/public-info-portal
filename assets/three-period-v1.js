// Restrict only the Hong Kong / daily three-period board. Keep published picks.
export function selectThreePeriodGroups(records, type, latest) {
  if (![1, 8].includes(Number(type))) return records;
  const period = Number(latest?.intPeriod || latest?.period || 0);
  const next = Number(latest?.nextIntLotteryNumber || latest?.nextLotteryNumber || (period ? period + 1 : 0));
  const maximum = next > 0 ? next + (2 - ((next - 1) % 3)) : (Number(type) === 1 ? 201 : 369);
  const seen = new Set();
  return records.filter(row => {
    if (row.section_key !== 'threeperiod') return true;
    if (row.lottery_type != null && Number(row.lottery_type) !== Number(type)) return false;
    let data;
    try { data = JSON.parse(row.content_json || '{}'); } catch { return false; }
    const issues = Array.isArray(data.issues) ? data.issues.map(Number) : [];
    if (!Array.isArray(issues) || issues.length !== 3 || !issues.every(value => Number.isInteger(value) && value > 0)
      || issues[1] !== issues[0] + 1 || issues[2] !== issues[0] + 2
      || (issues[0] - 1) % 3 !== 0 || issues[2] !== Number(row.period)
      || issues[2] > maximum || seen.has(issues[0])) return false;
    seen.add(issues[0]);
    return true;
  });
}
