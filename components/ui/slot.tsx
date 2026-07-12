import * as React from "react";

/**
 * Minimal `asChild` slot implementation - merges the parent's props/className
 * onto its single child so we can render buttons as links, etc., without
 * pulling in the full Radix dependency.
 */
export const Slot = React.forwardRef<
  HTMLElement,
  React.HTMLAttributes<HTMLElement> & { children?: React.ReactNode }
>(({ children, ...props }, ref) => {
  if (!React.isValidElement(children)) return null;
  const child = children as React.ReactElement<Record<string, unknown>>;
  const childProps = child.props;

  return React.cloneElement(child, {
    ...props,
    ...childProps,
    className: [props.className, childProps.className]
      .filter(Boolean)
      .join(" "),
    ref,
  } as Record<string, unknown>);
});
Slot.displayName = "Slot";
