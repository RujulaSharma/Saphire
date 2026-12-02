"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api, post } from "@/lib/api";
import type { Content } from "@/lib/types";
import { useUI } from "@/lib/store";
import { Loading, ErrorState } from "./ui";
const titles: Record<string, string> = {
  about: "Beauty, with intention.",
  faq: "A few thoughtful answers.",
  "shipping-policy": "On its way to you.",
  "return-policy": "Here to make it right.",
  "privacy-policy": "Your trust, thoughtfully kept.",
  "terms-and-conditions": "The finer details.",
};
export function Editorial({ page }: { page: string }) {
  const {
    data: content,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["content"],
    queryFn: () => api<Content>("/content"),
  });
  const { notify } = useUI();
  const [busy, setBusy] = useState(false);
  const [sizeTab, setSizeTab] = useState("Rings");
  async function contact(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = e.currentTarget;
    const values = new FormData(form);
    try {
      const result = await post("/support", {
        email: values.get("email"),
        subject: values.get("subject"),
        message: values.get("message"),
      });
      notify(
        `${result.message} Reference: ${result.id.slice(-8).toUpperCase()}`,
      );
      form.reset();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (page === "contact")
    return (
      <main id="main" className="editorial-page">
        <span className="eyebrow">ALWAYS HERE FOR YOU</span>
        <h1>
          Let’s talk,
          <br />
          <em>beautiful.</em>
        </h1>
        <p style={{ marginBottom: 30 }}>
          A question about a piece, help with an order, or simply a hello. Send
          us a note and our team will get back to you.
        </p>
        <form className="form-stack" onSubmit={contact}>
          <div className="form-field">
            <label htmlFor="contact-email">Your email</label>
            <input id="contact-email" type="email" name="email" required />
          </div>
          <div className="form-field">
            <label htmlFor="contact-subject">How can we help?</label>
            <input
              id="contact-subject"
              name="subject"
              required
              minLength={3}
              maxLength={150}
            />
          </div>
          <div className="form-field">
            <label htmlFor="contact-message">Your message</label>
            <textarea
              id="contact-message"
              name="message"
              required
              minLength={10}
              maxLength={3000}
            />
          </div>
          <button className="button" disabled={busy}>
            {busy ? "SENDING…" : "SEND YOUR NOTE"}
          </button>
        </form>
      </main>
    );
  if (page === "size-guide") {
    const rows: Record<string, string[][]> = {
      Rings: [
        ["US size", "Inside diameter", "Circumference"],
        ["US 6", "16.5 mm", "51.8 mm"],
        ["US 7", "17.3 mm", "54.4 mm"],
        ["US 8", "18.1 mm", "56.9 mm"],
      ],
      Bracelets: [
        ["Fit", "Wrist circumference", "Suggested length"],
        ["Small", "14–15 cm", "16–17 cm"],
        ["Medium", "16–17 cm", "18–19 cm"],
        ["Large", "18–19 cm", "20–21 cm"],
      ],
      Bangles: [
        ["Indian size", "Inside diameter", "Circumference"],
        ["2-4", "57.2 mm", "179.6 mm"],
        ["2-6", "60.3 mm", "189.5 mm"],
        ["2-8", "63.5 mm", "199.5 mm"],
      ],
      Necklaces: [
        ["Style", "Typical length", "Placement"],
        ["Choker", "35–40 cm", "Base of neck"],
        ["Princess", "45 cm", "Collarbone"],
        ["Matinee", "50–60 cm", "Upper chest"],
      ],
    };
    return (
      <main id="main" className="editorial-page">
        <span className="eyebrow">A FIT THAT FEELS LIKE YOU</span>
        <h1>
          Find your
          <br />
          <em>perfect fit.</em>
        </h1>
        <p>
          Measure with a soft tape, or wrap a strip of paper around the widest
          part and measure it flat. Measure at the end of the day, with your
          hands at a comfortable temperature. Size guides are approximate; check
          the dimensions on each product page.
        </p>
        <div className="size-tabs">
          {Object.keys(rows).map((t) => (
            <button
              key={t}
              className={sizeTab === t ? "selected" : ""}
              onClick={() => setSizeTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <table className="size-table">
          <thead>
            <tr>
              {rows[sizeTab][0].map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows[sizeTab].slice(1).map((r, i) => (
              <tr key={i}>
                {r.map((c) => (
                  <td key={c}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ marginTop: 25 }}>
          Between sizes? We recommend the larger fit. For bangles, measure your
          knuckles with your thumb tucked in. For necklaces, lay a string at
          your preferred length before measuring.
        </p>
      </main>
    );
  }
  if (page === "jewellery-care")
    return (
      <main id="main" className="editorial-page">
        <span className="eyebrow">A LITTLE CARE. A LASTING SPARKLE.</span>
        <h1>
          Love your pieces.
          <br />
          <em>They’ll love you back.</em>
        </h1>
        {[
          [
            "The last thing on. The first thing off.",
            "Put jewellery on after perfume, lotions and skincare. Remove before bathing, swimming, exercising or sleeping. Moisture and chemicals can affect plating and delicate stones.",
          ],
          [
            "Keep your favourites close, separately.",
            "Store pieces individually in soft pouches in a cool, dry place. Keep chains fastened to avoid tangles. Protect pearls from heat and abrasive surfaces.",
          ],
          [
            "A soft touch is all it takes.",
            "Gently wipe with a soft, dry cloth after wearing. Avoid polishing solutions on plated jewellery and do not use ultrasonic cleaners on pearls or glued settings.",
          ],
          [
            "Know your materials.",
            "Gold-plated and rose gold-plated jewellery has a surface finish that can naturally wear over time. Sterling silver can tarnish. All materials, plating and synthetic stones are disclosed on the product page.",
          ],
        ].map(([title, body]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        ))}
        <Link className="button" href="/shop">
          BACK TO BEAUTIFUL THINGS
        </Link>
      </main>
    );
  if (page === "gifting")
    return (
      <main id="main">
        <div className="page-heading">
          <span className="eyebrow">THE ART OF GIVING</span>
          <h1>A beautiful thought.</h1>
          <p>For someone special. For a milestone. For absolutely no reason.</p>
        </div>
        <div className="editorial-page">
          <img
            className="editorial-image"
            src="/images/photo-1611652022419-a9419f74343d.jpg"
            alt="A considered collection of gold-plated jewellery"
          />
          <h2>Something they’ll keep close.</h2>
          <p>
            Choose a piece that feels like them. Add our signature gift
            packaging and a personal message at checkout for ₹199. The little
            details make all the difference.
          </p>
          <Link className="button" href="/shop?occasion=Birthday+gifts">
            DISCOVER BEAUTIFUL GIFTS
          </Link>
          <h2>A little inspiration.</h2>
          <div className="occasion-links">
            {["Birthday gifts", "Anniversary gifts", "Wedding collection"].map(
              (o) => (
                <Link key={o} href={`/shop?occasion=${encodeURIComponent(o)}`}>
                  {o}
                </Link>
              ),
            )}
          </div>
        </div>
      </main>
    );
  return (
    <main id="main" className="editorial-page">
      <span className="eyebrow">THE WORLD OF SAPHIRE</span>
      <h1>{titles[page] || "A little more Saphire."}</h1>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error.message} />
      ) : (
        <p>{content?.settings[page]}</p>
      )}
      {page === "about" && (
        <>
          <img
            className="editorial-image"
            src="/images/photo-1599643477877-530eb83abc8e.jpg"
            alt="Contemporary jewellery with considered details"
          />
          <h2>Timeless Elegance. Distinctly Yours.</h2>
          <p>
            Luxury is in the way something makes you feel. In a favourite
            detail. In the confidence of wearing what you love. That’s the world
            we’re building at Saphire.
          </p>
          <Link className="button" href="/shop">
            DISCOVER YOUR SAPHIRE
          </Link>
        </>
      )}
      {page === "faq" && (
        <>
          <h2>What materials do you use?</h2>
          <p>
            Every product page lists its base material, plating and stones.
            Gold-plated pieces are not solid gold. Synthetic stones and cubic
            zirconia are described accurately.
          </p>
          <h2>How can I track an order?</h2>
          <p>
            Sign in and open Your orders. Shipping details and tracking
            information appear when your order is dispatched.
          </p>
          <h2>Can I send a gift?</h2>
          <p>
            Yes. Select signature gift packaging and add a message at checkout.
          </p>
          <Link className="button button-outline" href="/contact">
            STILL HAVE A QUESTION?
          </Link>
        </>
      )}
    </main>
  );
}
