"use client";
import { ErrorState } from "@/components/ui";
export default function Error({ reset }: { reset: () => void }) {
  return (
    <main id="main">
      <ErrorState
        message="We couldn’t display this page. Please give it another try."
        retry={reset}
      />
    </main>
  );
}
