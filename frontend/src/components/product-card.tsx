"use client";
import Link from "next/link";
import { Heart, Plus, Eye } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, money, post } from "@/lib/api";
import type { Product, User } from "@/lib/types";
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
  const { data: user } = useQuery({
    queryKey: ["me"],
    queryFn: () => api<User | null>("/auth/me"),
  });
  const { data: wishlist } = useQuery({
    queryKey: ["wishlist"],
    queryFn: () => api<{ product: Product }[]>("/wishlist"),
    enabled: !!user,
  });
  const saved = wishlist?.some((i) => i.product.id === product.id);
  async function wish() {
    if (!user) {
      notify("Sign in to save your favourite pieces.");
      return;
    }
    try {
      await (saved
        ? api(`/wishlist/${product.id}`, { method: "DELETE" })
        : post("/wishlist", { productId: product.id }));
      await client.invalidateQueries({ queryKey: ["wishlist"] });
      notify(saved ? "Removed from your wishlist." : "Saved to your wishlist.");
    } catch (e) {
      notify((e as Error).message);
    }
  }
  async function add() {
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
    try {
      await post("/cart/items", { variantId: available[0].id, quantity: 1 });
      await client.invalidateQueries({ queryKey: ["cart"] });
      openBag();
    } catch (e) {
      notify((e as Error).message);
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
          <button onClick={add} disabled={!stock}>
            <Plus size={16} /> ADD TO BAG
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
