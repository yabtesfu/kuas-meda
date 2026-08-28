import * as React from "react";
import { Slot } from "./slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-heavy text-sm font-black transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:hover:translate-y-0 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-200 [&:hover_svg]:scale-105 [&:active_svg]:scale-105 motion-reduce:[&_svg]:transform-none motion-reduce:[&_svg]:transition-none",
  {
    variants: {
      variant: {
        default: "bg-pitch text-white hover:bg-pitch-dark active:bg-pitch-dark",
        secondary:
          "bg-navy text-white hover:bg-navy-800 active:bg-navy-800",
        outline:
          "border border-border bg-card text-foreground hover:bg-muted active:bg-muted",
        ghost: "text-foreground hover:bg-muted active:bg-muted",
        destructive: "bg-red-600 text-white hover:bg-red-700 active:bg-red-700",
        link: "text-pitch underline-offset-4 hover:underline active:underline",
      },
      size: {
        default: "h-9 px-3.5 py-1.5",
        sm: "h-8 px-3 text-xs",
        // 40px tall with 24px side padding, DESIGN-nike.md's pill, trimmed to
        // our scale and still above the 40px comfortable-tap floor.
        lg: "h-10 px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
