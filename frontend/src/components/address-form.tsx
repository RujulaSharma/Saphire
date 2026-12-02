"use client";
import { useState } from "react";
import type { Address } from "@/lib/types";
export const blankAddress: Address = {
  label: "Home",
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  landmark: "",
  city: "",
  state: "",
  pinCode: "",
  country: "India",
  isDefault: false,
};
export function AddressForm({
  initial = blankAddress,
  onSave,
  button = "SAVE ADDRESS",
}: {
  initial?: Address;
  onSave: (address: Address) => Promise<void>;
  button?: string;
}) {
  const [value, setValue] = useState({ ...initial });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: keyof Address, v: string | boolean) =>
    setValue((a) => ({ ...a, [key]: v }));
  const field = (
    label: string,
    key: keyof Address,
    required = true,
    extra: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <div className="form-field">
      <label htmlFor={`address-${key}`}>{label}</label>
      <input
        id={`address-${key}`}
        value={String(value[key] || "")}
        onChange={(e) => set(key, e.target.value)}
        required={required}
        maxLength={200}
        {...extra}
      />
    </div>
  );
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onSave(value);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="form-stack" onSubmit={submit}>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-row">
        {field("Full name", "fullName", true, {
          autoComplete: "name",
          minLength: 2,
        })}
        {field("Mobile number", "phone", true, {
          autoComplete: "tel",
          inputMode: "tel",
          pattern: "[6-9][0-9]{9}",
          maxLength: 10,
          title: "10-digit Indian mobile number",
        })}
      </div>
      {field("Address line 1", "line1", true, {
        autoComplete: "address-line1",
        minLength: 5,
      })}
      {field("Address line 2 · optional", "line2", false, {
        autoComplete: "address-line2",
      })}
      <div className="form-row">
        {field("Landmark · optional", "landmark", false)}
        {field("Alternate phone · optional", "alternatePhone", false, {
          inputMode: "tel",
          maxLength: 15,
        })}
      </div>
      <div className="form-row">
        {field("City", "city", true, {
          autoComplete: "address-level2",
          minLength: 2,
        })}
        {field("State", "state", true, {
          autoComplete: "address-level1",
          minLength: 2,
        })}
      </div>
      <div className="form-row">
        {field("PIN code", "pinCode", true, {
          autoComplete: "postal-code",
          inputMode: "numeric",
          pattern: "[1-9][0-9]{5}",
          maxLength: 6,
        })}
        <div className="form-field">
          <label htmlFor="address-label">Address label</label>
          <select
            id="address-label"
            value={value.label}
            onChange={(e) => set("label", e.target.value)}
          >
            <option>Home</option>
            <option>Work</option>
            <option>Other</option>
          </select>
        </div>
      </div>
      <p className="tax-note">Country: India</p>
      <label className="check-label">
        <input
          type="checkbox"
          checked={value.isDefault}
          onChange={(e) => set("isDefault", e.target.checked)}
        />
        Make this my default address
      </label>
      <button className="button" disabled={busy}>
        {busy ? "SAVING…" : button}
      </button>
    </form>
  );
}
