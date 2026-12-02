"use client";
import { useState, useCallback } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { api, post, money, human } from "@/lib/api";
import type { Order, User } from "@/lib/types";
import { useUI } from "@/lib/store";
import { Loading, ErrorState, Modal } from "./ui";
export function OrderDetail({
  id,
  confirmation = false,
}: {
  id: string;
  confirmation?: boolean;
}) {
  const {
    data: order,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["order", id],
    queryFn: () => api<Order>(`/orders/${id}`),
    enabled: !!id,
  });
  const { data: user } = useQuery({
    queryKey: ["me"],
    queryFn: () => api<User | null>("/auth/me"),
  });
  const client = useQueryClient();
  const { notify } = useUI();
  const [action, setAction] = useState<"cancel" | "return" | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const close = useCallback(() => setAction(null), []);
  if (!id)
    return (
      <main id="main">
        <ErrorState message="Choose an order from your account to see its details." />
      </main>
    );
  if (isLoading)
    return (
      <main id="main">
        <Loading />
      </main>
    );
  if (error)
    return (
      <main id="main">
        <ErrorState message={error.message} retry={refetch} />
      </main>
    );
  if (!order) return null;
  async function perform() {
    setBusy(true);
    setFormError("");
    try {
      await post(
        `/orders/${id}/${action === "cancel" ? "cancel" : "returns"}`,
        action === "return" ? { reason } : {},
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ["order", id] }),
        client.invalidateQueries({ queryKey: ["orders"] }),
      ]);
      setAction(null);
      notify(
        action === "cancel"
          ? "Your order has been cancelled."
          : "Your return request has been received.",
      );
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function reorder() {
    try {
      const r = await post(`/orders/${id}/reorder`, {});
      await client.invalidateQueries({ queryKey: ["cart"] });
      notify(r.message);
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return (
    <main id="main">
      {confirmation && (
        <div className="confirmation">
          <CheckCircle2 size={45} strokeWidth={1} />
          <span className="eyebrow">A NEW CHAPTER BEGINS</span>
          <h1>Something lovely is on its way.</h1>
          <p>
            Thank you for choosing Saphire. Your order{" "}
            <strong>{order.number}</strong> is confirmed. An order confirmation
            email has been queued for {order.email}.
          </p>
          {order.payment.provider === "development" && (
            <p className="development-notice">
              DEVELOPMENT SIMULATION · No money has been collected.
            </p>
          )}
        </div>
      )}
      <div className="order-detail-page">
        <div className="order-detail-heading">
          <div>
            <h1>{order.number}</h1>
            <p>
              Placed on{" "}
              {new Date(order.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
          <span className={`status-badge ${order.status.toLowerCase()}`}>
            {human(order.status)}
          </span>
        </div>
        <div className="order-columns">
          <div>
            {order.items.map((i) => (
              <div className="bag-item" key={i.id}>
                <img src={i.image} alt={i.name} />
                <div>
                  <h3>{i.name}</h3>
                  <p>
                    {i.size} · Qty {i.quantity}
                  </p>
                  <strong>{money(i.unitPrice * i.quantity)}</strong>
                </div>
              </div>
            ))}
            <div className="checkout-review-block">
              <h3>A beautiful destination.</h3>
              <p>
                {order.address.fullName}
                <br />
                {order.address.line1}
                <br />
                {order.address.line2}
                <br />
                {order.address.city}, {order.address.state}{" "}
                {order.address.pinCode}
              </p>
            </div>
            <div className="summary-line">
              <span>Subtotal</span>
              <span>{money(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="summary-line">
                <span>Discount</span>
                <span>−{money(order.discount)}</span>
              </div>
            )}
            <div className="summary-line">
              <span>Shipping</span>
              <span>
                {order.shipping ? money(order.shipping) : "Complimentary"}
              </span>
            </div>
            {order.giftPackaging > 0 && (
              <div className="summary-line">
                <span>Gift packaging</span>
                <span>{money(order.giftPackaging)}</span>
              </div>
            )}
            <div className="summary-line total">
              <span>Total</span>
              <strong>{money(order.total)}</strong>
            </div>
            <p className="tax-note">
              Includes tax of {money(order.tax)}. Payment:{" "}
              {human(order.payment.status)} ·{" "}
              {order.payment.method === "development"
                ? "Development simulation"
                : "Cash on delivery"}
            </p>
          </div>
          <aside>
            <div className="timeline">
              <h2>Your order’s journey.</h2>
              {order.history.map((h) => (
                <div className="timeline-event" key={h.id}>
                  <h3>{human(h.status)}</h3>
                  {h.note && <p>{h.note}</p>}
                  <time>{new Date(h.createdAt).toLocaleString("en-IN")}</time>
                </div>
              ))}
            </div>
            {order.shipment && (
              <div className="address-card" style={{ marginTop: 25 }}>
                <h3>On its way.</h3>
                <p>
                  {order.shipment.carrier}
                  <br />
                  {order.shipment.trackingNumber}
                </p>
                {order.shipment.trackingUrl && (
                  <a
                    className="text-link"
                    href={order.shipment.trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    TRACK SHIPMENT
                  </a>
                )}
              </div>
            )}
            {order.returns.map((r) => (
              <div
                key={r.id}
                className="address-card"
                style={{ marginTop: 25 }}
              >
                <h3>Return request</h3>
                <p>{r.reason}</p>
                <span className="status-badge">{human(r.status)}</span>
              </div>
            ))}
          </aside>
        </div>
        <div className="order-detail-actions">
          <a
            className="button button-outline"
            href={`/api/orders/${order.id}/invoice`}
            download
          >
            DOWNLOAD INVOICE
          </a>
          {user && (
            <button className="button button-outline" onClick={reorder}>
              REORDER AVAILABLE PIECES
            </button>
          )}
          {user &&
            ["PENDING", "CONFIRMED", "PROCESSING", "PACKED"].includes(
              order.status,
            ) && (
              <button
                className="button button-outline"
                onClick={() => setAction("cancel")}
              >
                CANCEL ORDER
              </button>
            )}
          {user && order.status === "DELIVERED" && (
            <button
              className="button button-outline"
              onClick={() => setAction("return")}
            >
              REQUEST A RETURN
            </button>
          )}
          <Link className="button" href="/shop">
            EXPLORE MORE SAPHIRE
          </Link>
        </div>
        {!user && (
          <p className="tax-note">
            Guest order access is available on this browser. Contact support
            with your order number for cancellation or return assistance.
          </p>
        )}
        <Link className="text-link" href="/contact">
          A LITTLE HELP WITH YOUR ORDER
        </Link>
      </div>
      {action && (
        <Modal
          title={
            action === "cancel" ? "Cancel this order?" : "Let’s make it right."
          }
          onClose={close}
        >
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              perform();
            }}
          >
            {formError && <p className="form-error">{formError}</p>}
            {action === "return" ? (
              <div className="form-field">
                <label htmlFor="return-reason">
                  Tell us what wasn’t quite right.
                </label>
                <textarea
                  id="return-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                  minLength={10}
                  maxLength={1000}
                />
              </div>
            ) : (
              <p style={{ fontSize: 13 }}>
                We’ll cancel your order and release its stock. Any eligible
                refund will be reviewed by our team.
              </p>
            )}
            <button className="button" disabled={busy}>
              {busy
                ? "SAVING…"
                : action === "cancel"
                  ? "CONFIRM CANCELLATION"
                  : "SUBMIT RETURN REQUEST"}
            </button>
          </form>
        </Modal>
      )}
    </main>
  );
}
