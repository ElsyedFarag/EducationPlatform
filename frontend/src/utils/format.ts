// Dates arrive in UTC; always display in Saudi time (Gregorian calendar).
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("ar-SA-u-ca-gregory", {
    timeZone: "Asia/Riyadh",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// For date-only values ("2026-09-01"): no timezone shifting.
export function formatDate(dateOnly: string): string {
  return new Date(dateOnly + "T00:00:00Z").toLocaleDateString("ar-SA-u-ca-gregory", {
    timeZone: "UTC",
    dateStyle: "medium",
  });
}
