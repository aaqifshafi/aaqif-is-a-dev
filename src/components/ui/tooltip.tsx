"use client"

import * as React from "react"
import { Tooltip as TooltipPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

function Tooltip({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

function TooltipTrigger({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

/**
 * Restyled for the whole site: a small rounded label on the popover surface
 * (like the dock and the hover cards), with no pointer arrow. It rises 4px and
 * fades in from its trigger; keyboard hints (`data-slot="kbd"`) sit in a
 * small rounded key chip.
 *
 * It moves on a transition, not keyframes, so leaving the trigger halfway
 * through the entrance fades it back out from where it is, and coming back
 * mid-exit brings it back from there (`presence-hold`, globals.css). Moving
 * on to a neighbour's tooltip (`instant-open`) shows it at once.
 */
function TooltipContent({
  className,
  sideOffset = 6,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        className={cn(
          "z-50 inline-flex w-fit max-w-xs origin-(--radix-tooltip-content-transform-origin) items-center gap-1.5 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs leading-none text-popover-foreground shadow-(--glass-shadow)",
          "has-data-[slot=kbd]:pr-1.5",
          "**:data-[slot=kbd]:rounded-sm **:data-[slot=kbd]:bg-primary/8 **:data-[slot=kbd]:px-1.5 **:data-[slot=kbd]:py-1 **:data-[slot=kbd]:leading-none **:data-[slot=kbd]:text-on-surface-variant",
          "transition-[opacity,scale,translate] duration-150 ease-snappy starting:opacity-0 starting:scale-95",
          "starting:data-[side=bottom]:-translate-y-1 starting:data-[side=left]:translate-x-1 starting:data-[side=right]:-translate-x-1 starting:data-[side=top]:translate-y-1",
          "data-[state=instant-open]:transition-none data-closed:opacity-0 data-closed:scale-95 data-closed:animate-[presence-hold_150ms]",
          className
        )}
        {...props}
      >
        {children}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
