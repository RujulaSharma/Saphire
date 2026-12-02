"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Minus,
  Plus,
  Heart,
  Truck,
  Gift,
  ShieldCheck,
  Star,
} from "lucide-react";
import { api, post, money } from "@/lib/api";
import type { Product, Catalog, User } from "@/lib/types";
import { useUI } from "@/lib/store";
import { Modal, Loading, ErrorState, Empty } from "./ui";
import { ProductCard } from "./product-card";
export function ProductPurchase({
  product,
  compact = false,
  onAdded,
}: {
  product: Product;
  compact?: boolean;
  onAdded?: () => void;
}) {
  const [selected, setSelected] = useState(product.variants[0]?.id || "");
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState("");
  const [delivery, setDelivery] = useState("");
  const [checking, setChecking] = useState(false);
  const client = useQueryClient();
  const router = useRouter();
  const { openBag, notify } = useUI();
  const variant = product.variants.find((v) => v.id === selected);
  const inStock = (variant?.inventory?.quantity || 0) > 0;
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
  async function add(buy = false) {
    if (!variant) return;
    setBusy(true);
    try {
      await post("/cart/items", { variantId: variant.id, quantity });
      await client.invalidateQueries({ queryKey: ["cart"] });
      onAdded?.();
      if (buy) router.push("/checkout");
      else openBag();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function wish() {
    if (!user) {
      notify("Sign in to save this piece to your wishlist.");
      return;
    }
    try {
      await (saved
        ? api(`/wishlist/${product.id}`, { method: "DELETE" })
        : post("/wishlist", { productId: product.id }));
      await client.invalidateQueries({ queryKey: ["wishlist"] });
    } catch (e) {
      notify((e as Error).message);
    }
  }
  async function check() {
    setChecking(true);
    try {
      const result = await api<{ message: string }>(
        `/serviceability/${encodeURIComponent(pin)}`,
      );
      setDelivery(result.message);
    } catch (e) {
      setDelivery((e as Error).message);
    } finally {
      setChecking(false);
    }
  }
  const rating = product.reviews.length
    ? product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length
    : 0;
  return (
    <div className="product-purchase">
      <span className="eyebrow">
        {product.category.name} · {product.sku}
      </span>
      {compact ? <h2>{product.name}</h2> : <h1>{product.name}</h1>}
      {!!rating && (
        <div className="product-rating">
          <Star size={13} fill="currentColor" />
          {rating.toFixed(1)}
          <a href="#reviews">
            {product.reviews.length} customer{" "}
            {product.reviews.length === 1 ? "review" : "reviews"}
          </a>
        </div>
      )}
      <div className="detail-price">
        {money(variant?.price ?? product.price)}
        {product.compareAtPrice && <del>{money(product.compareAtPrice)}</del>}
      </div>
      <p className="tax-note">Inclusive of all applicable taxes.</p>
      <p className="product-short-description">
        {product.material.name}. {product.plating}.{" "}
        {product.description.split(". ").slice(0, 2).join(". ")}.
      </p>
      <div className="selection-heading">
        <span>SIZE · {variant?.size}</span>
        <Link href="/size-guide">Find your size</Link>
      </div>
      <div className="variant-buttons">
        {product.variants.map((v) => (
          <button
            key={v.id}
            className={selected === v.id ? "selected" : ""}
            onClick={() => {
              setSelected(v.id);
              setQuantity(1);
            }}
            aria-pressed={selected === v.id}
          >
            {v.size}
          </button>
        ))}
      </div>
      <p className={`availability ${!inStock ? "out" : ""}`}>
        {inStock
          ? variant!.inventory!.quantity <= 5
            ? `Only ${variant!.inventory!.quantity} left — a little treasure.`
            : "Available · ready to be yours"
          : "Currently out of stock"}
      </p>
      <div className="purchase-actions">
        <div className="quantity-control">
          <button
            aria-label="Decrease quantity"
            onClick={() => setQuantity((q) => q - 1)}
            disabled={quantity <= 1}
          >
            <Minus size={13} />
          </button>
          <span>{quantity}</span>
          <button
            aria-label="Increase quantity"
            onClick={() => setQuantity((q) => q + 1)}
            disabled={
              quantity >= Math.min(10, variant?.inventory?.quantity || 0)
            }
          >
            <Plus size={13} />
          </button>
        </div>
        <button
          className="button"
          onClick={() => add()}
          disabled={busy || !inStock}
        >
          {busy ? "ADDING…" : inStock ? "ADD TO BAG" : "OUT OF STOCK"}
        </button>
        <button
          className="icon-button"
          aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
          onClick={wish}
        >
          <Heart
            size={20}
            fill={saved ? "currentColor" : "none"}
            strokeWidth={1.2}
          />
        </button>
      </div>
      {!compact && (
        <button
          className="button button-outline buy-now"
          onClick={() => add(true)}
          disabled={busy || !inStock}
        >
          BUY NOW
        </button>
      )}
      {compact ? (
        <Link
          className="text-link"
          href={`/product/${product.slug}`}
          onClick={onAdded}
        >
          VIEW ALL DETAILS
        </Link>
      ) : (
        <>
          <div className="delivery-check">
            <label htmlFor="delivery-pin">
              <Truck size={17} />A little closer to your doorstep.
            </label>
            <div>
              <input
                id="delivery-pin"
                value={pin}
                onChange={(e) =>
                  setPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                placeholder="Enter your delivery PIN code"
              />
              <button onClick={check} disabled={pin.length !== 6 || checking}>
                {checking ? "CHECKING…" : "CHECK"}
              </button>
            </div>
            {delivery && <p role="status">{delivery}</p>}
          </div>
          <div className="product-promises">
            <span>
              <Gift size={18} strokeWidth={1.1} />
              Signature packaging
            </span>
            <span>
              <ShieldCheck size={18} strokeWidth={1.1} />
              Materials disclosed
            </span>
            <span>
              <Heart size={18} strokeWidth={1.1} />
              Made to be cherished
            </span>
          </div>
          <div className="product-info">
            <details open>
              <summary>THE FINER DETAILS</summary>
              <div>
                {[
                  ["Material", product.material.name],
                  ["Plating", product.plating],
                  ["Stone", product.gemstone?.name || "No gemstone"],
                  ["Colour", product.color],
                  ["Dimensions", product.dimensions],
                  ["Weight", product.weight],
                  ["SKU", variant?.sku || product.sku],
                ].map(([label, value]) => (
                  <div className="spec-row" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            </details>
            <details>
              <summary>A LITTLE CARE GOES A LONG WAY</summary>
              <div>
                {product.care}
                <br />
                <Link href="/jewellery-care" className="text-link">
                  OUR CARE GUIDE
                </Link>
              </div>
            </details>
            <details>
              <summary>SHIPPING & RETURNS</summary>
              <div>
                Complimentary standard shipping above ₹2,999. Estimated delivery
                in 5–7 business days. Eligible returns can be requested within 7
                days of delivery.{" "}
                <Link href="/return-policy">Read our return policy.</Link>
              </div>
            </details>
          </div>
        </>
      )}
    </div>
  );
}
export function ProductDetail({
  slug,
  initialProduct,
}: {
  slug: string;
  initialProduct?: Product;
}) {
  const {
    data: product,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["product", slug],
    queryFn: () => api<Product>(`/products/${slug}`),
    initialData: initialProduct,
  });
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [review, setReview] = useState(false);
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);
  const [reviewError, setReviewError] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const { notify } = useUI();
  const { data: related } = useQuery({
    queryKey: ["related", product?.category.slug],
    queryFn: () =>
      api<Catalog>(`/products?category=${product!.category.slug}&limit=5`),
    enabled: !!product,
  });
  const { data: recent } = useQuery({
    queryKey: ["recent-products", recentSlugs],
    queryFn: async () =>
      Promise.all(
        recentSlugs
          .slice(0, 4)
          .map((s) => api<Product>(`/products/${s}`).catch(() => null)),
      ),
    enabled: recentSlugs.length > 0,
  });
  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(
        localStorage.getItem("saphire.recent") || "[]",
      );
      const slugs = Array.isArray(stored)
        ? stored.filter((s) => typeof s === "string")
        : [];
      setRecentSlugs(slugs.filter((s) => s !== slug));
      localStorage.setItem(
        "saphire.recent",
        JSON.stringify([slug, ...slugs.filter((s) => s !== slug)].slice(0, 12)),
      );
    } catch {}
    setIndex(0);
  }, [slug]);
  const closeZoom = useCallback(() => setZoom(false), []);
  const closeReview = useCallback(() => setReview(false), []);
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
  if (!product) return null;
  async function submitReview(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setReviewBusy(true);
    setReviewError("");
    const form = new FormData(e.currentTarget);
    try {
      const result = await post(`/products/${product!.id}/reviews`, {
        rating: Number(form.get("rating")),
        title: form.get("title"),
        body: form.get("body"),
      });
      notify(result.message);
      setReview(false);
    } catch (e) {
      setReviewError((e as Error).message);
    } finally {
      setReviewBusy(false);
    }
  }
  const image = product.images[index];
  return (
    <main id="main" className="product-page">
      <div className="breadcrumb">
        <Link href="/">Home</Link>
        <span>/</span>
        <Link href="/shop">Jewellery</Link>
        <span>/</span>
        <Link href={`/shop?category=${product.category.slug}`}>
          {product.category.name}
        </Link>
        <span>/</span>
        <span>{product.name}</span>
      </div>
      <div className="product-detail-grid">
        <div className="product-gallery">
          <div className="product-thumbs">
            {product.images.map((img, i) => (
              <button
                key={img.id}
                onClick={() => setIndex(i)}
                className={index === i ? "selected" : ""}
                aria-label={`View ${img.type === "video" ? "video" : `image ${i + 1}`}`}
              >
                <img
                  src={img.type === "video" ? product.images[0]?.url : img.url}
                  alt={img.alt}
                />
              </button>
            ))}
          </div>
          <div className="main-product-image">
            {image?.type === "video" ? (
              <video src={image.url} controls />
            ) : (
              <button
                onClick={() => setZoom(true)}
                aria-label="Enlarge product image"
              >
                <img src={image?.url} alt={image?.alt || product.name} />
              </button>
            )}
            <span>A CLOSER LOOK AT SOMETHING SPECIAL</span>
          </div>
        </div>
        <ProductPurchase key={product.id} product={product} />
      </div>
      <section className="review-section" id="reviews">
        <div className="review-header">
          <h2>Stories from you.</h2>
          <button
            className="button button-outline"
            onClick={() => setReview(true)}
          >
            WRITE A REVIEW
          </button>
        </div>
        {product.reviews.length ? (
          <div className="review-list">
            {product.reviews.map((r) => (
              <article key={r.id} className="review-card">
                <span className="review-stars">
                  {"★".repeat(r.rating)}
                  {"☆".repeat(5 - r.rating)}
                </span>
                <h3>{r.title}</h3>
                <p>{r.body}</p>
                <p style={{ marginTop: 15 }}>{r.user.name}</p>
                {r.verifiedPurchase && <small>Verified purchase</small>}
              </article>
            ))}
          </div>
        ) : (
          <Empty
            title="The first chapter is yours."
            description="No customer reviews yet. Share your experience after you’ve made this piece your own."
          />
        )}
      </section>
      {!!related?.products.filter((p) => p.id !== product.id).length && (
        <section className="related-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">A BEAUTIFUL PAIRING</span>
              <h2>
                A little more to <em>love.</em>
              </h2>
            </div>
          </div>
          <div className="product-grid">
            {related.products
              .filter((p) => p.id !== product.id)
              .slice(0, 4)
              .map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
          </div>
        </section>
      )}
      {!!recent?.filter(Boolean).length && (
        <section className="recently-viewed">
          <h2>On your mind, again.</h2>
          <div className="product-grid">
            {recent
              .filter((p): p is Product => !!p)
              .map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
          </div>
        </section>
      )}
      {zoom && (
        <Modal title={product.name} onClose={closeZoom} wide>
          <img
            className="zoom-image"
            src={image?.url}
            alt={image?.alt || product.name}
          />
        </Modal>
      )}
      {review && (
        <Modal title="Your Saphire story" onClose={closeReview}>
          <form className="form-stack" onSubmit={submitReview}>
            {reviewError && (
              <p className="form-error" role="alert">
                {reviewError}
              </p>
            )}
            <div className="form-field">
              <label htmlFor="rating">Your rating</label>
              <select id="rating" name="rating" defaultValue="5">
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} stars
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="review-title">A few words</label>
              <input
                id="review-title"
                name="title"
                required
                minLength={3}
                maxLength={120}
              />
            </div>
            <div className="form-field">
              <label htmlFor="review-body">Your experience</label>
              <textarea
                id="review-body"
                name="body"
                required
                minLength={10}
                maxLength={2000}
              />
            </div>
            <p className="tax-note">
              Please sign in before submitting. Reviews are checked before
              publication.
            </p>
            <button className="button" disabled={reviewBusy}>
              {reviewBusy ? "SUBMITTING…" : "SUBMIT REVIEW"}
            </button>
          </form>
        </Modal>
      )}
    </main>
  );
}
