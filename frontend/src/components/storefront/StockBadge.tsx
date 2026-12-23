interface StockBadgeProps {
  stockQuantity: number;
  showCount?: boolean;
}

export function StockBadge({
  stockQuantity,
  showCount = false,
}: StockBadgeProps) {
  if (stockQuantity <= 0) {
    return (
      <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800">
        Out of stock
      </span>
    );
  }

  if (stockQuantity <= 5) {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
        Only {stockQuantity} left
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
      {showCount ? `In stock (${stockQuantity} available)` : "In stock"}
    </span>
  );
}
