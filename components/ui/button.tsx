import * as React from "react";
import { Slot } from "./slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-[calc(0.5rem*var(--kx-btn-scale))] whitespace-nowrap max-sm:whitespace-normal max-sm:text-center rounded-full font-heavy text-[calc(0.875rem*var(--kx-btn-scale))] font-black transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:hover:translate-y-0 [&_svg]:size-[calc(1rem*var(--kx-btn-scale))] [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-200 [&:hover_svg]:scale-105 [&:active_svg]:scale-105 motion-reduce:[&_svg]:transform-none motion-reduce:[&_svg]:transition-none",
  {
    variants: {
      variant: {
        // The face rides on the variant: the primary glows, the navy and the
        // destructive speak in capitals, the outline and the link lean italic,
        // the ghost stays plain bold. Recipes live in globals.css.
        default: "kx-btn-glow bg-pitch text-white hover:bg-pitch-dark active:bg-pitch-dark",
        secondary:
          "kx-btn-caps bg-navy text-white hover:bg-navy-800 active:bg-navy-800",
        outline:
          "kx-btn-italic border border-border bg-card text-foreground hover:bg-muted active:bg-muted",
        ghost: "kx-btn-bold text-foreground hover:bg-muted active:bg-muted",
        destructive: "kx-btn-caps bg-red-600 text-white hover:bg-red-700 active:bg-red-700",
        link: "kx-btn-italic text-pitch underline-offset-4 hover:underline active:underline",
      },
      size: {
        // Every dimension multiplies through --kx-btn-scale (globals.css), so
        // the product's button scale is one number, not four files.
        default:
          "min-h-[calc(2.25rem*var(--kx-btn-scale))] px-[calc(0.875rem*var(--kx-btn-scale))] py-[calc(0.375rem*var(--kx-btn-scale))]",
        sm: "min-h-[calc(2rem*var(--kx-btn-scale))] px-[calc(0.75rem*var(--kx-btn-scale))] text-[calc(0.75rem*var(--kx-btn-scale))]",
        // 40px tall with 24px side padding at scale 1, DESIGN-nike.md's pill.
        lg: "min-h-[calc(2.5rem*var(--kx-btn-scale))] px-[calc(1.5rem*var(--kx-btn-scale))] text-[calc(0.875rem*var(--kx-btn-scale))]",
        icon: "min-h-[calc(2.25rem*var(--kx-btn-scale))] w-[calc(2.25rem*var(--kx-btn-scale))]",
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
