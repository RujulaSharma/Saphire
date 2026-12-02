"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useWishlist } from "@/lib/use-wishlist";
import { Heart, Plus, Eye } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { api, money, post } from "@/lib/api";
import type { Product, Cart } from "@/lib/types";
import { useUI } from "@/lib/store";
export function ProductCard({
  product,
  index = 0,
}: {
  product: Product;
  index?: number;
}) {
  const client = useQueryClient();
  const { notify, setQuickView, openBag } = useUI();
  const { saved, pending: wishing, toggle: wish } = useWishlist(product);
  const [adding, setAdding] = useState(false);
  const addingRef = useRef(false);
  async function add() {
    if (addingRef.current) return;
    const available = product.variants.filter(
      (v) => (v.inventory?.quantity || 0) > 0,
    );
    if (product.variants.length > 1) {
      setQuickView(product.slug);
      return;
    }
    if (!available.length) {
      notify("This piece is currently out of stock.");
      return;
    }
    addingRef.current = true;
    setAdding(true);
    try {
      await client.cancelQueries({ queryKey: ["cart"] });
      const result = await post<Cart>("/cart/items", { variantId: available[0].id, quantity: 1 });
      const cart = result.items ? result : await api<Cart>("/cart");
      client.setQueryData(["cart"], cart);
      openBag();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      addingRef.current = false;
      setAdding(false);
    }
  }
  const stock = product.variants.some((v) => (v.inventory?.quantity || 0) > 0);
  return (
    <article className="product-card">
      <div className="product-photo">
        <Link
          href={`/product/${product.slug}`}
          aria-label={`Discover ${product.name}`}
        >
          <img
            src={product.images[0]?.url}
            alt={product.images[0]?.alt || product.name}
            loading="lazy"
          />
        </Link>
        <span className="product-label">
          {!stock
            ? "OUT OF STOCK"
            : index === 0
              ? "THE EVERYDAY EDIT"
              : product.compareAtPrice
                ? "A LITTLE EXTRA LUXURY"
                : ""}
        </span>
        <button
          className={`wish-button ${saved ? "saved" : ""}`}
          aria-label={`${saved ? "Remove" : "Save"} ${product.name} ${saved ? "from" : "to"} wishlist`}
          onClick={wish}
          disabled={wishing}
          aria-pressed={saved}
          aria-busy={wishing}
        >
          <Heart
            size={19}
            fill={saved ? "currentColor" : "none"}
            strokeWidth={1.3}
          />
        </button>
        <div className="product-actions">
          <button onClick={() => setQuickView(product.slug)}>
            <Eye size={16} /> QUICK VIEW
          </button>
          <button onClick={add} disabled={!stock || adding} aria-busy={adding}>
            <Plus size={16} /> {adding ? "ADDING…" : "ADD TO BAG"}
          </button>
        </div>
      </div>
      <div className="product-meta">
        <p>{product.material.name}</p>
        <Link href={`/product/${product.slug}`}>
          <h3>{product.name}</h3>
        </Link>
        <div className="product-price">
          {money(product.price)}{" "}
          {product.compareAtPrice && <del>{money(product.compareAtPrice)}</del>}
        </div>
        <span
          className={`color-dot ${product.color === "Silver" ? "silver" : product.color === "Rose gold" ? "rose" : ""}`}
          title={product.color}
        />
      </div>
    </article>
  );
}
