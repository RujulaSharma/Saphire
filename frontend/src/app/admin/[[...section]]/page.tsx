import type { Metadata } from "next";
import { Admin } from "@/components/admin";
import "../admin.css";
export const metadata: Metadata = {
  title: "Management suite",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ section?: string[] }>;
}) {
  const { section } = await params;
  return (
    <Admin
      section={
        section?.[0] === "login" ? "dashboard" : section?.[0] || "dashboard"
      }
    />
  );
}
