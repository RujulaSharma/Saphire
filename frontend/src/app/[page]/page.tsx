import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { Editorial } from "@/components/editorial";
import { Loading } from "@/components/ui";
const auth = [
  "login",
  "register",
  "forgot-password",
  "reset-password",
  "verify-email",
] as const;
const editorial = [
  "about",
  "contact",
  "faq",
  "jewellery-care",
  "size-guide",
  "shipping-policy",
  "return-policy",
  "privacy-policy",
  "terms-and-conditions",
  "gifting",
];
export async function generateMetadata({
  params,
}: {
  params: Promise<{ page: string }>;
}): Promise<Metadata> {
  const { page } = await params;
  return {
    title: page
      .split("-")
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(" "),
    ...(auth.includes(page as any)
      ? { robots: { index: false, follow: false } }
      : {}),
    alternates: { canonical: `/${page}` },
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ page: string }>;
}) {
  const { page } = await params;
  if (auth.includes(page as any))
    return (
      <Suspense fallback={<Loading />}>
        <AuthForm mode={page as (typeof auth)[number]} />
      </Suspense>
    );
  if (editorial.includes(page)) return <Editorial page={page} />;
  notFound();
}
