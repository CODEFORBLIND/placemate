import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-[6px] border border-transparent text-[13.5px] font-medium whitespace-nowrap transition-all duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.99]",
        ink:
          "bg-foreground text-background hover:bg-foreground/90 active:scale-[0.99]",
        outline:
          "border-border bg-card text-foreground hover:bg-accent hover:border-input",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-accent",
        ghost:
          "text-muted-foreground hover:bg-accent hover:text-foreground",
        shell:
          "border-shell-border bg-shell-accent/60 text-shell-foreground hover:bg-shell-accent hover:border-shell-muted/40 focus-visible:ring-shell-foreground/30 focus-visible:ring-offset-shell",
        "shell-ghost":
          "text-shell-muted hover:bg-shell-accent hover:text-shell-foreground focus-visible:ring-shell-foreground/30 focus-visible:ring-offset-shell",
        destructive:
          "border-destructive/30 bg-card text-destructive hover:bg-destructive/8 hover:border-destructive/50",
        "destructive-solid":
          "bg-destructive text-white hover:bg-destructive/90",
        positive:
          "border-emerald-700/25 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100/80 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 gap-2 px-3.5",
        xs: "h-7 gap-1.5 px-2.5 text-[12.5px]",
        sm: "h-8 gap-1.5 px-3 text-[13px]",
        lg: "h-10 gap-2 px-5 text-[14px]",
        icon: "size-9",
        "icon-xs": "size-7",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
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
