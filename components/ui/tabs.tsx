"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn("group/tabs flex flex-col gap-5", className)}
      {...props}
    />
  );
}

const tabsListVariants = cva(
  "inline-flex items-center text-muted-foreground",
  {
    variants: {
      variant: {
        default:
          "w-full gap-7 border-b border-border bg-transparent p-0 rounded-none",
        segmented:
          "w-fit gap-1 rounded-md border border-border bg-[#111115] p-1",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function TabsList({
  className,
  variant = "default",
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex items-center justify-center gap-2 pb-3 pt-1 text-[14px] font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:text-foreground disabled:pointer-events-none disabled:opacity-45",
        "data-active:text-foreground",
        "after:pointer-events-none after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:bg-foreground after:opacity-0 after:transition-opacity data-active:after:opacity-100",
        "in-data-[variant=segmented]:rounded-[4px] in-data-[variant=segmented]:px-3.5 in-data-[variant=segmented]:py-1.5 in-data-[variant=segmented]:after:hidden in-data-[variant=segmented]:data-active:bg-[#222228] in-data-[variant=segmented]:data-active:text-white",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 text-[15px] outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
