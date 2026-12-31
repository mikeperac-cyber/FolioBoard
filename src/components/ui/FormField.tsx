import React, { useId } from 'react';

export interface FieldLabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  /** Required ID of the associated form control (WCAG 2.2 SC 1.3.1 / H44). */
  htmlFor: string;
}

export const FieldLabel = React.forwardRef<HTMLLabelElement, FieldLabelProps>(
  ({ htmlFor, ...rest }, ref) => <label ref={ref} htmlFor={htmlFor} {...rest} />
);

FieldLabel.displayName = 'FieldLabel';

export type AccessibleControlLabelProps =
  | {
      /** Visible label text rendered via `<FieldLabel htmlFor={id}>` (WCAG 2.2 H44). */
      label: string;
      srOnlyLabel?: never;
      labelledBy?: never;
      labelClassName?: string;
      containerClassName?: string;
    }
  | {
      label?: never;
      /** Accessible name for compact controls where a visible label does not fit (WCAG 2.2 ARIA14). */
      srOnlyLabel: string;
      labelledBy?: never;
      labelClassName?: never;
      containerClassName?: never;
    }
  | {
      label?: never;
      srOnlyLabel?: never;
      /** ID(s) of external label element(s) via `aria-labelledby` (WCAG 2.2 ARIA16). */
      labelledBy: string;
      labelClassName?: never;
      containerClassName?: never;
    };

export type AccessibleInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'aria-label' | 'aria-labelledby'
> &
  AccessibleControlLabelProps;

export const AccessibleInput = React.forwardRef<HTMLInputElement, AccessibleInputProps>(
  (props, ref) => {
    const generatedId = useId();
    const {
      id,
      label,
      srOnlyLabel,
      labelledBy,
      labelClassName,
      containerClassName,
      ...rest
    } = props;
    const controlId = id ?? generatedId;

    if (label !== undefined) {
      return (
        <div className={containerClassName}>
          <FieldLabel htmlFor={controlId} className={labelClassName}>
            {label}
          </FieldLabel>
          <input ref={ref} id={controlId} {...rest} />
        </div>
      );
    }

    return (
      <input
        ref={ref}
        id={controlId}
        aria-label={srOnlyLabel}
        aria-labelledby={labelledBy}
        {...rest}
      />
    );
  }
);

AccessibleInput.displayName = 'AccessibleInput';

export type AccessibleSelectProps = Omit<
  React.SelectHTMLAttributes<HTMLSelectElement>,
  'aria-label' | 'aria-labelledby'
> &
  AccessibleControlLabelProps;

export const AccessibleSelect = React.forwardRef<HTMLSelectElement, AccessibleSelectProps>(
  (props, ref) => {
    const generatedId = useId();
    const {
      id,
      label,
      srOnlyLabel,
      labelledBy,
      labelClassName,
      containerClassName,
      children,
      ...rest
    } = props;
    const controlId = id ?? generatedId;

    if (label !== undefined) {
      return (
        <div className={containerClassName}>
          <FieldLabel htmlFor={controlId} className={labelClassName}>
            {label}
          </FieldLabel>
          <select ref={ref} id={controlId} {...rest}>
            {children}
          </select>
        </div>
      );
    }

    return (
      <select
        ref={ref}
        id={controlId}
        aria-label={srOnlyLabel}
        aria-labelledby={labelledBy}
        {...rest}
      >
        {children}
      </select>
    );
  }
);

AccessibleSelect.displayName = 'AccessibleSelect';

export type AccessibleTextareaProps = Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  'aria-label' | 'aria-labelledby'
> &
  AccessibleControlLabelProps;

export const AccessibleTextarea = React.forwardRef<HTMLTextAreaElement, AccessibleTextareaProps>(
  (props, ref) => {
    const generatedId = useId();
    const {
      id,
      label,
      srOnlyLabel,
      labelledBy,
      labelClassName,
      containerClassName,
      ...rest
    } = props;
    const controlId = id ?? generatedId;

    if (label !== undefined) {
      return (
        <div className={containerClassName}>
          <FieldLabel htmlFor={controlId} className={labelClassName}>
            {label}
          </FieldLabel>
          <textarea ref={ref} id={controlId} {...rest} />
        </div>
      );
    }

    return (
      <textarea
        ref={ref}
        id={controlId}
        aria-label={srOnlyLabel}
        aria-labelledby={labelledBy}
        {...rest}
      />
    );
  }
);

AccessibleTextarea.displayName = 'AccessibleTextarea';
