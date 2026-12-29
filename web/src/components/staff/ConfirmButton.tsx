"use client";

import { useFormStatus } from "react-dom";

/** A form button that asks first. Use it for anything that can't be undone. */
export function ConfirmButton({ ask, children, className = "text-xs text-faint hover:text-brand", ...rest }: { ask: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} disabled={pending} onClick={(e) => { if (!window.confirm(ask)) e.preventDefault(); }} className={`${className} disabled:opacity-50`}>
      {children}
    </button>
  );
}
