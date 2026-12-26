/**
 * La pull-to-refresh: dacă filtrul „Azi" a fost aplicat într-o zi anterioară și
 * datele nu au fost schimbate manual, returnează intervalul nou (azi).
 * Altfel returnează null și refresh-ul reîncarcă exact ce e pe ecran.
 */
export function staleTodayRange(
  quickFilter: string,
  start: string,
  end: string,
  appliedDay: string,
  todayStr: string
): { start: string; end: string } | null {
  if (quickFilter !== "today") return null;
  if (!appliedDay || appliedDay === todayStr) return null;
  if (start !== appliedDay || end !== appliedDay) return null;
  return { start: todayStr, end: todayStr };
}
