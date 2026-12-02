import type { Metadata } from "next";
import { cache } from "react";
import { ProductDetail } from "@/components/product-detail";
import type { Product } from "@/lib/types";
const getProduct = cache(async (slug: string): Promise<Product | undefined> => {
  try {
    const res = await fetch(
      `${process.env.API_ORIGIN || "http://127.0.0.1:4100"}/api/products/${encodeURIComponent(slug)}`,
      { next: { revalidate: 60 } },
    );
    return res.ok ? await res.json() : undefined;
  } catch {
    return undefined;
  }
});
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProduct(slug);
  return p
    ? {
        title: p.name,
        description: p.description,
        alternates: { canonical: `/product/${slug}` },
        openGraph: { images: [{ url: p.images[0]?.url }] },
      }
    : { title: "Discover Saphire jewellery" };
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const p = await getProduct(slug);
  const schema = p
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: p.name,
        description: p.description,
        image: p.images.map((i) => i.url),
        sku: p.sku,
        brand: { "@type": "Brand", name: "SAPHIRE" },
        material: p.material.name,
        offers: {
          "@type": "Offer",
          url: `https://saphire.cv/product/${p.slug}`,
          priceCurrency: "INR",
          price: (p.price / 100).toFixed(2),
          availability: p.variants.some((v) => (v.inventory?.quantity || 0) > 0)
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
        },
      }
    : null;
  return (
    <>
      {schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <ProductDetail slug={slug} initialProduct={p} />
    </>
  );
}
