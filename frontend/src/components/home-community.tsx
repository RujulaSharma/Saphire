"use client";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Product } from "@/lib/types";
import { ProductCard } from "./product-card";
export function HomeCommunity() {
  const [slugs, setSlugs] = useState<string[]>([]);
  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(
        localStorage.getItem("saphire.recent") || "[]",
      );
      if (Array.isArray(stored))
        setSlugs(stored.filter((s) => typeof s === "string").slice(0, 4));
    } catch {}
  }, []);
  const { data: products } = useQuery({
    queryKey: ["home-recent", slugs],
    queryFn: () =>
      Promise.all(
        slugs.map((s) => api<Product>(`/products/${s}`).catch(() => null)),
      ),
    enabled: slugs.length > 0,
  });
  const { data: reviews } = useQuery({
    queryKey: ["submitted-testimonials"],
    queryFn: () =>
      api<
        {
          id: string;
          title: string;
          body: string;
          rating: number;
          user: { name: string };
          product: { name: string };
        }[]
      >("/reviews"),
  });
  return (
    <>
      {!!products?.filter(Boolean).length && (
        <section className="section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">A LITTLE SOMETHING ON YOUR MIND</span>
              <h2>
                Worth another <em>look.</em>
              </h2>
            </div>
          </div>
          <div className="product-grid">
            {products
              .filter((p): p is Product => !!p)
              .map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
          </div>
        </section>
      )}
      {!!reviews?.length && (
        <section className="section" style={{ background: "#f0ece3" }}>
          <div className="center-heading" style={{ marginBottom: 35 }}>
            <span className="eyebrow">REAL PIECES. PERSONAL STORIES.</span>
            <h2>
              A little love, <em>from you.</em>
            </h2>
          </div>
          <div className="review-list">
            {reviews.map((r) => (
              <article className="review-card" key={r.id}>
                <span className="review-stars">{"★".repeat(r.rating)}</span>
                <h3>{r.title}</h3>
                <p>{r.body}</p>
                <p style={{ marginTop: 15 }}>
                  {r.user.name} · {r.product.name}
                </p>
                <small>Verified purchase</small>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
