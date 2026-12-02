import { Checkout } from "@/components/checkout";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <Checkout />;
}
