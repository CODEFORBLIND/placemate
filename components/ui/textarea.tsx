import * as React from "react";
import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-24 w-full rounded-md border border-input bg-[#0d0d10] px-3.5 py-2.5 text-[14px] text-foreground transition-colors outline-none placeholder:text-[#7a7a85] hover:border-[#3e3e46] focus-visible:border-[#71717a] focus-visible:ring-2 focus-visible:ring-white/10 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
