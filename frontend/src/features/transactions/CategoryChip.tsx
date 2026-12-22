/** Renders a category name as a small pill. Shows a muted "No category" pill when name is absent. */
export function CategoryChip({ name }: { name: string | null | undefined }) {
  if (name) {
    return (
      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
        {name}
      </span>
    )
  }
  return (
    <span className="inline-flex rounded-full bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-400 ring-1 ring-inset ring-slate-200">
      No category
    </span>
  )
}
