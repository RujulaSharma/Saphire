import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/account",
        "/checkout",
        "/orders",
        "/bag",
        "/wishlist",
        "/login",
        "/register",
        "/reset-password",
        "/verify-email",
        "/api",
      ],
    },
    sitemap: "https://saphire.cv/sitemap.xml",
  };
}
