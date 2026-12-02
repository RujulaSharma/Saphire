"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  Gift,
  Truck,
  ShieldCheck,
  Heart,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Catalog, Category, Collection, Content } from "@/lib/types";
import { ProductCard } from "@/components/product-card";
import { HomeCommunity } from "@/components/home-community";
import { Loading, ErrorState } from "@/components/ui";
export default function Home() {
  const [edit, setEdit] = useState("featured");
  const [care, setCare] = useState<number | null>(0);
  const { data: content } = useQuery({
    queryKey: ["content"],
    queryFn: () => api<Content>("/content"),
  });
  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api<Category[]>("/categories"),
  });
  const { data: collections } = useQuery({
    queryKey: ["collections"],
    queryFn: () => api<Collection[]>("/collections"),
  });
  const {
    data: catalog,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["home-products", edit],
    queryFn: () => api<Catalog>(`/products?limit=4&sort=${edit}`),
  });
  const hero = content?.settings.hero;
  const featureCollections = collections?.filter((c) =>
    ["the-emerald-edit", "the-pearl-collection", "the-golden-hour"].includes(
      c.slug,
    ),
  );
  const careItems = [
    [
      "Wear with a little care.",
      "Put your jewellery on after perfume and skincare. Remove before swimming, showering or exercise to preserve the finish.",
    ],
    [
      "Keep your favourites close.",
      "Store each piece separately in a soft pouch, away from direct sunlight and moisture.",
    ],
    [
      "A gentle touch goes a long way.",
      "Wipe gently with a soft, dry cloth after wear. Avoid abrasive cleaners, especially on plated jewellery.",
    ],
  ];
  return (
    <main id="main">
      <section className="hero">
        <div
          className="hero-image"
          style={hero?.image ? { backgroundImage: `url("${hero.image}")` } : {}}
        />
        <div className="hero-shade" />
        <motion.div
          className="hero-content"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <span className="eyebrow">
            <span className="little-line" />
            {hero?.eyebrow || "THE ART OF EVERYDAY LUXURY"}
          </span>
          <h1>
            {(hero?.title || "Some things\nare simply timeless.")
              .split("\n")
              .map((s: string, i: number) => (
                <span key={i}>{i === 1 ? <em>{s}</em> : s}</span>
              ))}
          </h1>
          <p>
            {hero?.description ||
              "Thoughtfully crafted jewellery. Quietly extraordinary.\nDiscover pieces that feel like you."}
          </p>
          <Link href={hero?.link || "/shop"} className="button button-light">
            {hero?.button || "EXPLORE THE COLLECTION"}
          </Link>
          <div className="hero-caption">
            <span className="hero-caption-rule" />
            NOT JUST JEWELLERY. A FEELING.
          </div>
        </motion.div>
        <div className="hero-bottom">
          <span>THE EVERYDAY, ELEVATED.</span>
          <div>
            <span className="slide-active" />
            <span />
            <span />
          </div>
          <span>EST. WITH INTENTION</span>
        </div>
      </section>
      <div className="trust-strip">
        <span>
          <Truck size={20} strokeWidth={1.2} />
          COMPLIMENTARY SHIPPING ABOVE ₹2,999
        </span>
        <span>
          <Gift size={20} strokeWidth={1.2} />
          BEAUTIFULLY GIFT-WRAPPED
        </span>
        <span>
          <ShieldCheck size={20} strokeWidth={1.2} />
          THOUGHTFULLY SELECTED MATERIALS
        </span>
        <span>
          <Heart size={20} strokeWidth={1.2} />
          MADE FOR YOUR EVERYDAY
        </span>
      </div>
      <section className="section category-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">A LITTLE SOMETHING FOR EVERY YOU</span>
            <h2>
              Find your kind of <em>beautiful.</em>
            </h2>
          </div>
          <Link href="/shop" className="text-link">
            EXPLORE ALL JEWELLERY
          </Link>
        </div>
        <div className="category-grid">
          {categories?.slice(0, 6).map((c, i) => (
            <Link
              href={`/shop?category=${c.slug}`}
              key={c.id}
              className="category-card"
            >
              <div className={`category-image category-${i}`}>
                <img src={c.image} alt={c.name} loading="lazy" />
              </div>
              <h3>{c.name}</h3>
              <span>DISCOVER THE EDIT</span>
            </Link>
          )) ||
            Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="category-skeleton skeleton" />
            ))}
        </div>
      </section>
      <section className="section curated-section">
        <div className="center-heading">
          <span className="eyebrow">CURATED TO BE CHERISHED</span>
          <h2>
            Meet your new <em>favourites.</em>
          </h2>
          <p>The pieces you’ll reach for. The details they’ll remember.</p>
        </div>
        <div className="product-tabs">
          {[
            ["featured", "THE SAPHIRE EDIT"],
            ["newest", "JUST ARRIVED"],
            ["bestselling", "MOST LOVED"],
          ].map(([value, label]) => (
            <button
              key={value}
              className={edit === value ? "selected" : ""}
              onClick={() => setEdit(value)}
            >
              {label}
            </button>
          ))}
        </div>
        {isLoading ? (
          <div className="product-grid">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="product-skeleton skeleton" />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error.message} retry={refetch} />
        ) : (
          <div className="product-grid">
            {catalog?.products.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        )}
        <div className="center-action">
          <Link href={`/shop?sort=${edit}`} className="button button-outline">
            DISCOVER YOUR FAVOURITES
          </Link>
        </div>
      </section>
      <section className="story-banner">
        <div className="story-photo">
          <img
            src={
              collections?.find((c) => c.slug === "the-golden-hour")?.image ||
              categories?.[1]?.image
            }
            alt="Golden jewellery, softly illuminated"
            loading="lazy"
          />
          <span>THE GOLDEN HOUR COLLECTION</span>
        </div>
        <div className="story-content">
          <span className="eyebrow">A QUIET KIND OF EXTRAORDINARY</span>
          <h2>
            For the moments
            <br />
            that become <em>you.</em>
          </h2>
          <p>
            The first light. A favourite song. The way a little gold catches
            your eye. Beauty lives in the details, and we’re here to help you
            find yours.
          </p>
          <Link
            href="/shop?collection=the-golden-hour"
            className="button button-light"
          >
            DISCOVER THE GOLDEN HOUR
          </Link>
          <span className="story-flower">✧</span>
        </div>
      </section>
      <section className="section collection-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              DIFFERENT MOODS. ONE DISTINCTIVE YOU.
            </span>
            <h2>
              A world of <em>Saphire.</em>
            </h2>
          </div>
          <Link href="/collections" className="text-link">
            VIEW ALL COLLECTIONS
          </Link>
        </div>
        <div className="collection-grid">
          {featureCollections?.map((c, i) => (
            <Link
              href={`/shop?collection=${c.slug}`}
              key={c.id}
              className={`collection-card collection-tone-${i}`}
            >
              <img src={c.image} alt={c.name} loading="lazy" />
              <div>
                <span className="eyebrow">
                  {i === 0
                    ? "BOLD BY NATURE"
                    : i === 1
                      ? "EFFORTLESSLY TIMELESS"
                      : "WARMTH IN EVERY DETAIL"}
                </span>
                <h3>{c.name}</h3>
                <span className="text-link">EXPLORE COLLECTION</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="occasion-section">
        <div className="center-heading">
          <span className="eyebrow">LIFE DOESN’T WAIT FOR AN OCCASION</span>
          <h2>
            Neither should your <em>jewellery.</em>
          </h2>
        </div>
        <div className="occasion-links">
          {(content?.settings.occasions || []).slice(0, 6).map((o: string) => (
            <Link href={`/shop?occasion=${encodeURIComponent(o)}`} key={o}>
              {o}
              <Plus size={16} strokeWidth={1} />
            </Link>
          ))}
        </div>
      </section>
      <section className="section philosophy">
        <div className="philosophy-mark">
          S<span>✧</span>
        </div>
        <div>
          <span className="eyebrow">THE SAPHIRE PHILOSOPHY</span>
          <h2>
            Less fleeting.
            <br />
            More <em>forever feeling.</em>
          </h2>
          <p>
            We believe a beautiful piece does more than complete an outfit. It
            holds a little of who you are. Contemporary design, considered
            materials, and details worth slowing down for.
          </p>
          <Link href="/about" className="text-link">
            GET TO KNOW SAPHIRE
          </Link>
        </div>
      </section>
      <section className="care-section section">
        <div>
          <span className="eyebrow">BEAUTY THAT STAYS WITH YOU</span>
          <h2>
            A little love.
            <br />
            <em>A lasting sparkle.</em>
          </h2>
          <Link href="/jewellery-care" className="text-link">
            THE JEWELLERY CARE GUIDE
          </Link>
        </div>
        <div className="care-accordion">
          {careItems.map(([title, body], i) => (
            <div key={title}>
              <button
                aria-expanded={care === i}
                onClick={() => setCare(care === i ? null : i)}
              >
                {title}
                <Plus
                  size={17}
                  style={{ transform: care === i ? "rotate(45deg)" : "" }}
                />
              </button>
              {care === i && <p>{body}</p>}
            </div>
          ))}
        </div>
      </section>
      {content?.banners.map((b) => (
        <section
          className="content-banner"
          key={b.id}
          style={{
            backgroundImage: `linear-gradient(90deg,#12372add,transparent),url("${b.image}")`,
          }}
        >
          <span className="eyebrow">A NEW CHAPTER</span>
          <h2>{b.title}</h2>
          <p>{b.subtitle}</p>
          <Link className="button button-light" href={b.link}>
            DISCOVER MORE
          </Link>
        </section>
      ))}
      <section className="gifting-band">
        <Gift size={38} strokeWidth={1} />
        <div>
          <span className="eyebrow">THE ART OF GIVING</span>
          <h2>
            A beautiful thought, <em>beautifully wrapped.</em>
          </h2>
          <p>For someone special. For a milestone. For absolutely no reason.</p>
        </div>
        <Link href="/gifting" className="button button-outline">
          FIND THE PERFECT GIFT
        </Link>
      </section>
      <HomeCommunity />
    </main>
  );
}
