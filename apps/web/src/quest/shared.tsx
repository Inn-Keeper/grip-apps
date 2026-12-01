import React from "react";
import { t } from "@grip/core/i18n";
import { Field } from "../components/shared";
import { fieldStyle as inputStyle, miniBtn } from "../components/fieldStyles";

export { Field };

export function ActionButton({
  onClick,
  color,
  children,
}: {
  onClick: () => void;
  color: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      style={miniBtn(color ?? "")}
    >
      {children}
    </button>
  );
}

export function DateInput({
  value,
  onChange,
  invalid,
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
}) {
  return (
    <input
      style={inputStyle}
      value={value}
      aria-invalid={invalid}
      inputMode="numeric"
      maxLength={10}
      onChange={(e) => onChange(formatDateEntry(e.target.value))}
      placeholder={t("contacts.datePlaceholder")}
    />
  );
}

function formatDateEntry(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}
