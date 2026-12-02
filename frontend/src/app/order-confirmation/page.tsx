import { OrderDetail } from "@/components/order-detail";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Your order is confirmed",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  return <OrderDetail id={id || ""} confirmation />;
}
