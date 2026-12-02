import Link from "next/link";
export default function NotFound() {
  return (
    <main id="main">
      <div className="empty-state" style={{ minHeight: "60vh" }}>
        <span className="eyebrow">A LITTLE OFF THE BEATEN PATH</span>
        <h1 style={{ fontFamily: "var(--serif)", fontSize: 70 }}>
          Lost in the lovely.
        </h1>
        <p>
          This page seems to have wandered. There’s still something beautiful
          waiting for you.
        </p>
        <Link href="/" className="button">
          RETURN TO SAPHIRE
        </Link>
      </div>
    </main>
  );
}
