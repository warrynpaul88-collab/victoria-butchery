export function OrdersListSkeleton() {
  return (
    <div data-testid="orders-loading-state" aria-label="Loading orders">
      {/* Desktop/Tablet Table Skeleton */}
      <div className="hidden md:block divide-y divide-[var(--border-subtle)]">
        {[0, 1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="px-4 py-4 grid grid-cols-12 gap-4 items-center"
          >
            <div className="col-span-2 space-y-1.5">
              <div className="h-3.5 w-24 rounded-md admin-skeleton-shimmer" />
              <div className="h-2.5 w-14 rounded-md admin-skeleton-shimmer" />
            </div>
            <div className="col-span-2 space-y-1.5">
              <div className="h-3.5 w-28 rounded-md admin-skeleton-shimmer" />
              <div className="h-2.5 w-20 rounded-md admin-skeleton-shimmer" />
            </div>
            <div className="col-span-2">
              <div className="h-3.5 w-16 rounded-md admin-skeleton-shimmer" />
            </div>
            <div className="col-span-2 space-y-1.5">
              <div className="h-3.5 w-32 rounded-md admin-skeleton-shimmer" />
              <div className="h-2.5 w-24 rounded-md admin-skeleton-shimmer" />
            </div>
            <div className="col-span-2 space-y-1.5">
              <div className="h-3.5 w-14 rounded-md admin-skeleton-shimmer" />
              <div className="h-2.5 w-28 rounded-md admin-skeleton-shimmer" />
            </div>
            <div className="col-span-2 flex justify-end gap-2">
              <div className="h-9 w-9 rounded-full admin-skeleton-shimmer" />
              <div className="h-9 w-20 rounded-full admin-skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>

      {/* Mobile Cards Skeleton */}
      <div className="md:hidden divide-y divide-[var(--border-subtle)]">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="h-4 w-28 rounded-md admin-skeleton-shimmer" />
              <div className="h-6 w-16 rounded-full admin-skeleton-shimmer" />
            </div>
            <div className="h-3.5 w-40 rounded-md admin-skeleton-shimmer" />
            <div className="h-10 w-full rounded-xl admin-skeleton-shimmer" />
            <div className="grid grid-cols-2 gap-2">
              <div className="h-11 rounded-full admin-skeleton-shimmer" />
              <div className="h-11 rounded-full admin-skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CustomersDirectorySkeleton() {
  return (
    <div className="space-y-3" aria-label="Loading customer directory">
      {[0, 1, 2, 3].map((idx) => (
        <div key={idx} className="vb-admin-card rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2.5 flex-1">
            <div className="h-4 w-44 rounded-md admin-skeleton-shimmer" />
            <div className="h-3 w-64 rounded-md admin-skeleton-shimmer" />
            <div className="h-3 w-48 rounded-md admin-skeleton-shimmer" />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="h-11 w-24 rounded-full admin-skeleton-shimmer" />
            <div className="h-11 w-28 rounded-full admin-skeleton-shimmer" />
            <div className="h-11 w-28 rounded-full admin-skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ConversationsListSkeleton() {
  return (
    <div className="divide-y divide-[var(--border-subtle)]" aria-label="Loading conversations">
      {[0, 1, 2, 3, 4].map((idx) => (
        <div key={idx} className="p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="h-3.5 w-28 rounded-md admin-skeleton-shimmer" />
            <div className="h-3 w-12 rounded-md admin-skeleton-shimmer" />
          </div>
          <div className="h-3 w-24 rounded-md admin-skeleton-shimmer" />
          <div className="h-3 w-full rounded-md admin-skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}
