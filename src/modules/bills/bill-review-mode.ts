export function requiresPostpaidBillReview() {
  return process.env.POSTPAID_BILL_REVIEW_REQUIRED === 'true';
}

const YANGON_OFFSET_MS = 390 * 60_000;

export function billPeriodForReading(date: Date) {
  return new Date(date.getTime() + YANGON_OFFSET_MS).toISOString().slice(0, 7);
}

export function billPeriodBounds(period: string) {
  const start = new Date(`${period}-01T00:00:00+06:30`);
  const [year, month] = period.split('-').map(Number);
  const end = new Date(Date.UTC(year, month, 1) - YANGON_OFFSET_MS);
  return { start, end };
}
