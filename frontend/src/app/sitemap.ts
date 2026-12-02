import type { MetadataRoute } from "next";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = [
    "",
    "/shop",
    "/collections",
    "/about",
    "/contact",
    "/faq",
    "/jewellery-care",
    "/size-guide",
    "/gifting",
  ];
  try {
    const response = await fetch(
      `${process.env.API_ORIGIN || "http://127.0.0.1:4100"}/api/products?limit=60`,
    );
    if (response.ok) {
      const data = await response.json();
      pages.push(
        ...data.products.map((p: { slug: string }) => `/product/${p.slug}`),
      );
    }
  } catch {}
  return pages.map((path) => ({
    url: `https://saphire.cv${path}`,
    changeFrequency: "weekly",
    priority: path ? 0.7 : 1,
  }));
}
