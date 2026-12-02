"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Collection } from "@/lib/types";
import { Loading, ErrorState } from "@/components/ui";
export default function Page() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["collections"],
    queryFn: () => api<Collection[]>("/collections"),
  });
  return (
    <main id="main">
      <div className="page-heading">
        <span className="eyebrow">DIFFERENT MOODS. ONE DISTINCTIVE YOU.</span>
        <h1>A world of Saphire.</h1>
        <p>Every collection is a feeling. Find the one that feels like you.</p>
      </div>
      <div className="collections-page">
        {isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error.message} retry={refetch} />
        ) : (
          <div className="collection-grid">
            {data?.map((c) => (
              <Link
                className="collection-card"
                href={`/shop?collection=${c.slug}`}
                key={c.id}
              >
                <img src={c.image} alt={c.name} />
                <div>
                  <span className="eyebrow">THE SAPHIRE COLLECTIONS</span>
                  <h3>{c.name}</h3>
                  <span className="text-link">EXPLORE THE COLLECTION</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
