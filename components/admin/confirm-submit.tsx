"use client";

export function ConfirmSubmit({
  action,
  hiddenName,
  hiddenValue,
  children,
  confirmText,
  className = "btn btn-danger btn-sm",
}: {
  action: (formData: FormData) => void | Promise<void>;
  hiddenName: string;
  hiddenValue: string;
  children: React.ReactNode;
  confirmText: string;
  className?: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(confirmText)) event.preventDefault();
      }}
    >
      <input type="hidden" name={hiddenName} value={hiddenValue} />
      <button type="submit" className={className}>{children}</button>
    </form>
  );
}
