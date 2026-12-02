"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Product, User } from "@/lib/types";
import { ProductCard } from "@/components/product-card";
import { Loading, ErrorState, Empty } from "@/components/ui";
export default function Page() {
  const { data: user, isLoading: authLoading } = useQuery({
    queryKey: ["me"],
    queryFn: () => api<User | null>("/auth/me"),
  });
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["wishlist"],
    queryFn: () => api<{ product: Product }[]>("/wishlist"),
    enabled: !!user,
  });
  return (
    <main id="main">
      <div className="page-heading">
        <span className="eyebrow">KEEP YOUR FAVOURITES CLOSE</span>
        <h1>Your little wish list.</h1>
        <p>Some things are worth coming back to.</p>
      </div>
      <div className="wishlist-page">
        {authLoading ? (
          <Loading />
        ) : !user ? (
          <Empty
            title="Your favourites deserve a home."
            description="Sign in to keep your wishlist with you, wherever you go."
          >
            <Link href="/login?next=/wishlist" className="button">
              SIGN IN TO SAVE
            </Link>
          </Empty>
        ) : isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error.message} retry={refetch} />
        ) : !data?.length ? (
          <Empty
            title="A little room for beautiful things."
            description="Tap the heart on a piece you love, and we’ll keep it here for you."
          >
            <Link href="/shop" className="button">
              FIND YOUR FAVOURITES
            </Link>
          </Empty>
        ) : (
          <div className="product-grid">
            {data.map((item) => (
              <ProductCard product={item.product} key={item.product.id} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
