/**
 * South Korea Public Holidays (2025-2026)
 * Includes major lunar holidays and substitute holidays.
 */
const HOLIDAYS = {
  "2025": [
    "2025-01-01", // New Year's Day
    "2025-01-28", "2025-01-29", "2025-01-30", // Seollal
    "2025-03-01", // Independence Movement Day
    "2025-03-03", // Substitute for March 1st
    "2025-05-05", // Children's Day
    "2025-05-06", // Buddha's Birthday
    "2025-06-06", // Memorial Day
    "2025-08-15", // Liberation Day
    "2025-10-03", // National Foundation Day
    "2025-10-05", "2025-10-06", "2025-10-07", // Chuseok
    "2025-10-08", // Substitute for Chuseok
    "2025-10-09", // Hangeul Day
    "2025-12-25", // Christmas
  ],
  "2026": [
    "2026-01-01", // New Year's Day
    "2026-02-16", "2026-02-17", "2026-02-18", // Seollal
    "2026-03-01", // Independence Movement Day
    "2026-03-02", // Substitute for March 1st
    "2026-05-05", // Children's Day
    "2026-05-24", // Buddha's Birthday
    "2026-05-25", // Substitute for Buddha's Birthday
    "2026-06-03", // Local Election Day
    "2026-06-06", // Memorial Day
    "2026-07-17", // Constitution Day
    "2026-08-15", // Liberation Day
    "2026-08-17", // Substitute for Liberation Day
    "2026-09-24", "2026-09-25", "2026-09-26", // Chuseok
    "2026-10-03", // National Foundation Day
    "2026-10-05", // Substitute for National Foundation Day
    "2026-10-09", // Hangeul Day
    "2026-12-25", // Christmas
  ]
};

/**
 * Check if a date is a public holiday in South Korea.
 * @param {string} dateStr 'YYYY-MM-DD'
 * @returns {boolean}
 */
export function isPublicHoliday(dateStr) {
  const year = dateStr.split('-')[0];
  const list = HOLIDAYS[year] || [];
  return list.includes(dateStr);
}
