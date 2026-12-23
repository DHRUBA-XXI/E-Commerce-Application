const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatINR(amount: number): string {
  if (!Number.isFinite(amount)) {
    return "₹0.00";
  }
  return inrFormatter.format(amount);
}

export function formatOrderDate(isoInstant: string | null | undefined): string {
  if (!isoInstant) return "—";
  const date = new Date(isoInstant);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}
