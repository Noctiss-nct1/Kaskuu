"use client";

import { useState } from "react";

/** Kolom nominal rupiah: tampil dengan titik ribuan, mengirim angka murni lewat isian tersembunyi. */
export function MoneyInput({
  id, name, defaultValue, required, placeholder = "0", label,
}: {
  id: string;
  name: string;
  defaultValue?: number | null;
  required?: boolean;
  placeholder?: string;
  label: string;
}) {
  const [digits, setDigits] = useState(defaultValue ? String(defaultValue) : "");
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input type="hidden" name={name} value={digits} />
      <input
        id={id} inputMode="numeric" autoComplete="off" required={required} placeholder={placeholder} className="input"
        value={digits ? Number(digits).toLocaleString("id-ID") : ""}
        onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 13))}
      />
    </div>
  );
}
