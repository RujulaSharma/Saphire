"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post } from "./api";
import type { Product, User } from "./types";
import { useUI } from "./store";

type Entry = { product: Product };
const pendingProducts = new Set<string>();

export function useWishlist(product: Product) {
  const client = useQueryClient();
  const notify = useUI((state) => state.notify);
  const [pending, setPending] = useState(false);
  const { data: user } = useQuery({
    queryKey: ["me"], queryFn: () => api<User | null>("/auth/me"),
  });
  const { data: wishlist } = useQuery({
    queryKey: ["wishlist"], queryFn: () => api<Entry[]>("/wishlist"), enabled: !!user,
  });
  const saved = !!wishlist?.some((item) => item.product.id === product.id);
  async function toggle() {
    if (!user) return notify("Sign in to save your favourite pieces.");
    if (pendingProducts.has(product.id)) return;
    pendingProducts.add(product.id);
    setPending(true);
    let previous: Entry | undefined;
    try {
      await client.cancelQueries({ queryKey: ["wishlist"] });
      previous = client.getQueryData<Entry[]>(["wishlist"])?.find((item) => item.product.id === product.id);
      client.setQueryData<Entry[]>(["wishlist"], (items = []) => previous
        ? items.filter((item) => item.product.id !== product.id)
        : [{ product }, ...items]);
      await (previous
        ? api(`/wishlist/${product.id}`, { method: "DELETE" })
        : post("/wishlist", { productId: product.id }));
      notify(previous ? "Removed from your wishlist." : "Saved to your wishlist.");
    } catch (error) {
      // Restore only this piece so another simultaneous change is preserved.
      client.setQueryData<Entry[]>(["wishlist"], (items = []) => {
        const others = items.filter((item) => item.product.id !== product.id);
        return previous ? [previous, ...others] : others;
      });
      notify((error as Error).message);
    } finally {
      pendingProducts.delete(product.id);
      setPending(false);
      if (!pendingProducts.size) void client.invalidateQueries({ queryKey: ["wishlist"] });
    }
  }
  return { saved, pending, toggle };
}
