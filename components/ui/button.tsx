import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-md border border-transparent text-[14px] font-medium whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-[#2563eb] text-white border-[#3b82f6]/50 hover:bg-[#3b82f6] active:bg-[#1d4ed8]",
        outline:
          "border-[#2f2f3a] bg-[#14141a] text-foreground hover:bg-[#1b1c26] hover:border-[#3b82f6]/50",
        secondary:
          "bg-secondary text-secondary-foreground border-border hover:bg-[#24242e]",
        ghost:
          "text-muted-foreground hover:bg-[#171822] hover:text-foreground",
        destructive:
          "border-[#4c202c] bg-[#261218] text-[#f47b92] hover:bg-[#341720] hover:border-[#6e2a3b]",
        link: "text-[#60a5fa] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 gap-2 px-4",
        xs: "h-8 gap-1.5 px-3 text-[13px]",
        sm: "h-9 gap-1.5 px-3.5 text-[14px]",
        lg: "h-12 gap-2 px-6 text-[15px]",
        icon: "size-10",
        "icon-xs": "size-8",
        "icon-sm": "size-9",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
