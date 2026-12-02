"use client";
import { useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { post, money } from "@/lib/api";
import { useUI } from "@/lib/store";
import { Modal } from "./ui";
export function PaymentCollection({
  payment,
}: {
  payment: {
    id: string;
    amount: number;
    provider: string;
    status: string;
    order: { number: string; status?: string };
  };
}) {
  const [open, setOpen] = useState(false);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const { notify } = useUI();
  const close = useCallback(() => setOpen(false), []);
  if (
    payment.provider !== "cod" ||
    payment.status !== "PENDING" ||
    payment.order.status !== "DELIVERED"
  )
    return null;
  return (
    <>
      <button
        className="admin-edit"
        style={{ display: "block", marginTop: 8 }}
        onClick={() => setOpen(true)}
      >
        Record COD collection
      </button>
      {open && (
        <Modal title="Record a confirmed collection" onClose={close}>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                await post(`/admin/payments/${payment.id}/collection`, {
                  reference,
                });
                await client.invalidateQueries({
                  queryKey: ["admin", "payments"],
                });
                notify("Collection recorded with an audit entry.");
                setOpen(false);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {error && <p className="form-error">{error}</p>}
            <p style={{ fontSize: 13 }}>
              Record only independently confirmed collection of{" "}
              {money(payment.amount)} for {payment.order.number}.
            </p>
            <div className="form-field">
              <label htmlFor="collection-reference">
                Carrier remittance or receipt reference
              </label>
              <input
                id="collection-reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                required
                minLength={8}
                maxLength={200}
              />
            </div>
            <button className="button" disabled={busy}>
              {busy ? "RECORDING…" : "RECORD CONFIRMED COLLECTION"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
