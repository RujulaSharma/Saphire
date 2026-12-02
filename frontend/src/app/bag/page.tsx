"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Minus, Plus, Trash2, ShieldCheck } from "lucide-react";
import { api, patch, money } from "@/lib/api";
import type { Cart } from "@/lib/types";
import { useUI } from "@/lib/store";
import { Loading, ErrorState, Empty } from "@/components/ui";
export default function Page() {
  const {
    data: cart,
    isLoading,
    error,
    refetch,
  } = useQuery({ queryKey: ["cart"], queryFn: () => api<Cart>("/cart") });
  const client = useQueryClient();
  const { notify } = useUI();
  const [busy, setBusy] = useState("");
  async function update(id: string, quantity: number) {
    setBusy(id);
    try {
      await (quantity
        ? patch(`/cart/items/${id}`, { quantity })
        : api(`/cart/items/${id}`, { method: "DELETE" }));
      await client.invalidateQueries({ queryKey: ["cart"] });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  return (
    <main id="main">
      <div className="page-heading">
        <span className="eyebrow">A LITTLE CLOSER TO YOURS</span>
        <h1>Your beautiful choices.</h1>
        <p>Considered pieces. Ready for a new chapter with you.</p>
      </div>
      <div className="bag-page">
        {isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error.message} retry={refetch} />
        ) : !cart?.items.length ? (
          <Empty
            title="Something beautiful awaits."
            description="Your bag is waiting for a piece you’ll love."
          >
            <Link href="/shop" className="button">
              EXPLORE JEWELLERY
            </Link>
          </Empty>
        ) : (
          <div className="bag-page-grid">
            <div className="bag-items">
              {cart.items.map((item) => (
                <div className="bag-item" key={item.id}>
                  <img
                    src={item.variant.product.images[0]?.url}
                    alt={item.variant.product.name}
                  />
                  <div>
                    <p className="eyebrow">
                      {item.variant.product.material.name}
                    </p>
                    <Link href={`/product/${item.variant.product.slug}`}>
                      <h3>{item.variant.product.name}</h3>
                    </Link>
                    <p>
                      {item.variant.size} · {item.variant.color}
                    </p>
                    <strong>
                      {money(
                        (item.variant.price ?? item.variant.product.price) *
                          item.quantity,
                      )}
                    </strong>
                    <div className="bag-item-controls">
                      <div className="quantity-control">
                        <button
                          disabled={busy === item.id || item.quantity <= 1}
                          onClick={() => update(item.id, item.quantity - 1)}
                          aria-label="Decrease quantity"
                        >
                          <Minus size={12} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          disabled={busy === item.id || item.quantity >= 10}
                          onClick={() => update(item.id, item.quantity + 1)}
                          aria-label="Increase quantity"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <button
                        className="icon-button"
                        disabled={busy === item.id}
                        onClick={() => update(item.id, 0)}
                        aria-label={`Remove ${item.variant.product.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <aside className="bag-summary">
              <h2>The little details.</h2>
              <div>
                <span>Subtotal</span>
                <strong>{money(cart.totals.subtotal)}</strong>
              </div>
              <p>
                All taxes included. Shipping, gift wrapping and offers are
                confirmed at checkout.
              </p>
              <Link href="/checkout" className="button">
                CONTINUE TO CHECKOUT
              </Link>
              <Link className="text-link" href="/shop">
                KEEP EXPLORING
              </Link>
              <span className="secure-note">
                <ShieldCheck size={15} />
                Thoughtfully packed. Securely handled.
              </span>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
