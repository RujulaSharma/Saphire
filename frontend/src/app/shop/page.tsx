import { Suspense } from "react";
import { CatalogPage } from "@/components/catalog";
import { Loading } from "@/components/ui";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "The jewellery edit",
  alternates: { canonical: "/shop" },
};
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <CatalogPage />
    </Suspense>
  );
}
