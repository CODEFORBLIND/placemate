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
          "w-full gap-6 border-b border-border bg-transparent p-0 rounded-none overflow-x-auto",
        segmented:
          "w-fit gap-1 rounded-[7px] border border-border bg-muted/80 p-1",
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
        "relative inline-flex items-center justify-center gap-2 pb-2.5 pt-1 text-[13.5px] font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:text-foreground disabled:pointer-events-none disabled:opacity-45",
        "data-active:text-foreground",
        "after:pointer-events-none after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:bg-primary after:opacity-0 after:transition-opacity data-active:after:opacity-100",
        "in-data-[variant=segmented]:rounded-[5px] in-data-[variant=segmented]:px-3 in-data-[variant=segmented]:py-1.5 in-data-[variant=segmented]:after:hidden in-data-[variant=segmented]:data-active:bg-card in-data-[variant=segmented]:data-active:text-foreground in-data-[variant=segmented]:data-active:shadow-2xs",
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
      className={cn("flex-1 text-[14.5px] outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
