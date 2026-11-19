import * as React from "react"
import { useTheme } from "next-themes"
import { toast, Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"
import { useNotificationPopups } from "@/lib/preferences"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()
  const { enabled } = useNotificationPopups()

  React.useEffect(() => {
    if (!enabled) {
      toast.dismiss()
    }
  }, [enabled])

  if (!enabled) {
    return null
  }

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius-container)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          // --jd-* tokens are not overridden by any palette, so these look the same on all of them.
          // "!" beats the library's own per-type colours, which would otherwise win.
          success:
            "!border-[var(--jd-sage-300)] !bg-[var(--jd-sage-200)] !text-[var(--jd-espresso)]",
          error:
            "!border-[var(--jd-brick-200)] !bg-[var(--jd-brick-100)] !text-[var(--jd-espresso)]",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
