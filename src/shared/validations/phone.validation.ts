/**
 * Modul: Validasi: phone.validation.ts
 * Tanggung jawab: Schema Zod input API untuk phone (validasi).
 */

import { z } from "zod";

export const phoneSchema = z
  .string()
  .min(10, "Nomor HP minimal 10 digit (termasuk +62)")
  .max(16, "Nomor HP maksimal 16 digit")
  .refine((val) => val.startsWith("+62"), {
    message: "Nomor HP harus diawali dengan +62",
  })
  .refine((val) => /^\+62[0-9]+$/.test(val), {
    message: "Nomor HP hanya boleh berisi angka setelah +62",
  });

export const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>, onChange: (val: string) => void) => {
  let value = e.target.value;
  
  if (!value.startsWith("+62")) {
    value = "+62" + value.replace(/^\+?6?2?/, "");
  }
  
  const prefix = "+62";
  const rest = value.slice(prefix.length).replace(/[^0-9]/g, "");
  
  onChange(prefix + rest);
};
