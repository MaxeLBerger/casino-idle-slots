import { ComponentProps } from "react"
import * as ProgressPrimitive from "@radix-ui/react-progress"

import { cn } from "@/lib/utils"

function Progress({
  className,
  value,
  ...props
}: ComponentProps<typeof ProgressPrimitive.Root>) {
  const percent = Math.min(100, Math.max(0, value || 0))
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      className={cn(
        "bg-void/40 relative h-2 w-full overflow-hidden rounded-full",
        className
      )}
      // Radix meldet ohne `value` "unbestimmt" und lehnt Werte außerhalb 0 bis 100 ab.
      value={percent}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className="bg-accent h-full rounded-full w-full flex-1 transition-all"
        style={{ transform: `translateX(-${100 - percent}%)` }}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }
