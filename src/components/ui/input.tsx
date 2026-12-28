import * as React from "react"

import { cn } from "@/lib/utils"

const Input = React.forwardRef<
  HTMLInputElement,
  React.ComponentPropsWithoutRef<"input">
>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    data-slot="input"
    className={cn(
      "flex h-10 w-full min-w-0 rounded-sm bg-sunken px-3 text-sm text-ink outline-none transition-colors duration-150 placeholder:text-ink-faint hover:bg-paper focus-visible:outline-2 focus-visible:outline-brand disabled:pointer-events-none disabled:opacity-50 aria-invalid:outline-2 aria-invalid:outline-danger",
      className
    )}
    {...props}
  />
))
Input.displayName = "Input"

export { Input }
