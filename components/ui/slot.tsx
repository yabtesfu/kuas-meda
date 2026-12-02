import * as React from "react";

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
