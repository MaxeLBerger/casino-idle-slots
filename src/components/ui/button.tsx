import type { ComponentProps } from "react"

import { GameButton, type GameButtonProps } from "@/components/game/GameButton"

/**
 * Alte shadcn-Schnittstelle, nur noch für Komponenten ohne Screen. Sie zeichnet über `GameButton`,
 * damit es eine Knopf-Implementierung gibt. Neue Stellen nehmen `GameButton` direkt.
 */
const VARIANTS = {
  default: "gold",
  destructive: "danger",
  outline: "outline",
  secondary: "violet",
  ghost: "ghost",
  link: "link",
} as const satisfies Record<string, GameButtonProps["variant"]>

// Unter 44 px gibt es keine Größe mehr: "sm" und "lg" (früher 32 und 40 px) werden zu 44 px.
const SIZES = {
  default: "md",
  sm: "md",
  lg: "md",
  icon: "icon",
} as const satisfies Record<string, GameButtonProps["size"]>

type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof VARIANTS
  size?: keyof typeof SIZES
  asChild?: boolean
}

function Button({ variant = "default", size = "default", ...props }: ButtonProps) {
  return <GameButton variant={VARIANTS[variant]} size={SIZES[size]} {...props} />
}

export { Button }
