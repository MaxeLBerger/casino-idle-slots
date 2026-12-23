"use client"

import { ComponentProps } from "react"
import * as SwitchPrimitive from "@radix-ui/react-switch"

import { cn } from "@/lib/utils"

function Switch({
  className,
  ...props
}: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    // Trefferfläche 60 x 44 px, die sichtbare Schiene (52 x 30 px) steht in ihrer Mitte. An = türkis.
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "group/switch peer -mr-1 inline-flex h-11 w-15 shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      <span className="inline-flex h-[30px] w-[52px] items-center rounded-full p-[3px] transition-colors group-data-[state=checked]/switch:bg-accent group-data-[state=unchecked]/switch:bg-input">
        <SwitchPrimitive.Thumb
          data-slot="switch-thumb"
          className="pointer-events-none block size-6 rounded-full bg-snow shadow-sm transition-transform data-[state=checked]:translate-x-[22px]"
        />
      </span>
    </SwitchPrimitive.Root>
  )
}

export { Switch }
