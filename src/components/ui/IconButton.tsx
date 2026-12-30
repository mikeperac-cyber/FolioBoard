import React from 'react';

export interface IconButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'title'> {
  /** Required accessible name announced by screen readers (WCAG 2.2 SC 4.1.2 / ARIA14). */
  label: string;
  /** Optional native tooltip text. Defaults to `label`; pass `null` to omit `title`. */
  tooltip?: string | null;
  /** Toggle pressed state (`aria-pressed`). */
  pressed?: boolean;
  /** Popover, menu, or drawer expanded state (`aria-expanded`). */
  expanded?: boolean;
}

function decorateIcons(node: React.ReactNode): React.ReactNode {
  return React.Children.map(node, (child) => {
    if (!React.isValidElement(child)) {
      return child;
    }

    const props = child.props as Record<string, unknown>;

    if (child.type === React.Fragment) {
      return React.cloneElement(
        child as React.ReactElement<{ children?: React.ReactNode }>,
        undefined,
        decorateIcons(props.children as React.ReactNode)
      );
    }

    // Component elements (such as Lucide icons or decorative Framer Motion pills)
    // receive aria-hidden="true" unless explicitly overridden by the caller.
    if (typeof child.type !== 'string') {
      if (props['aria-hidden'] === undefined) {
        return React.cloneElement(
          child as React.ReactElement<Record<string, unknown>>,
          { 'aria-hidden': true }
        );
      }
      return child;
    }

    // Native HTML elements (e.g. wrapper spans) may wrap decorative Lucide icons.
    if (props.children !== undefined && props.children !== null) {
      return React.cloneElement(
        child as React.ReactElement<{ children?: React.ReactNode }>,
        undefined,
        decorateIcons(props.children as React.ReactNode)
      );
    }

    return child;
  });
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      label,
      tooltip,
      pressed,
      expanded,
      type = 'button',
      children,
      ...rest
    },
    ref
  ) => {
    const resolvedTitle = tooltip === undefined ? label : tooltip ?? undefined;

    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={resolvedTitle}
        aria-pressed={pressed}
        aria-expanded={expanded}
        {...rest}
      >
        {children !== undefined && children !== null ? decorateIcons(children) : null}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';
