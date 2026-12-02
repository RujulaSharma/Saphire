import { Suspense } from "react";
import type { Metadata } from "next";
import { Account } from "@/components/account";
import { Loading } from "@/components/ui";
export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Account />
    </Suspense>
  );
}
