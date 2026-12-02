"use client";
import Link from "next/link";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { SlidersHorizontal, Grid2X2, List, X } from "lucide-react";
import { api } from "@/lib/api";
import type { Catalog, Category, Collection } from "@/lib/types";
import { ProductCard } from "./product-card";
import { Loading, ErrorState, Empty } from "./ui";
export function CatalogPage() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [filters, setFilters] = useState(false);
  const [view, setView] = useState("grid");
  const query = params.toString();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["products", query],
    queryFn: () => api<Catalog>(`/products?${query}`),
  });
  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api<Category[]>("/categories"),
  });
  const { data: collections } = useQuery({
    queryKey: ["collections"],
    queryFn: () => api<Collection[]>("/collections"),
  });
  const { data: facets } = useQuery({
    queryKey: ["filters"],
    queryFn: () =>
      api<{
        materials: { name: string }[];
        gemstones: { name: string }[];
        colors: string[];
        occasions: string[];
        sizes: string[];
        platings: string[];
      }>("/filters"),
  });
  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    if (key === "category") next.delete("subcategory");
    router.push(`${pathname}?${next}`, { scroll: false });
  }
  const category = categories?.find((c) => c.slug === params.get("category"));
  const collection = collections?.find(
    (c) => c.slug === params.get("collection"),
  );
  const title = params.get("q")
    ? `A search for “${params.get("q")}”`
    : category?.name ||
      collection?.name ||
      (params.get("sort") === "newest"
        ? "Fresh perspectives."
        : params.get("sort") === "bestselling"
          ? "The most loved."
          : "The jewellery edit.");
  const groups = [
    [
      "Category",
      "category",
      categories?.map((c) => ({ value: c.slug, label: c.name })),
    ],
    [
      "Subcategory",
      "subcategory",
      category?.subcategories.map((c) => ({ value: c.slug, label: c.name })),
    ],
    [
      "Material",
      "material",
      facets?.materials.map((m) => ({ value: m.name, label: m.name })),
    ],
    [
      "Collection",
      "collection",
      collections?.map((c) => ({ value: c.slug, label: c.name })),
    ],
    [
      "Occasion",
      "occasion",
      facets?.occasions.map((v) => ({ value: v, label: v })),
    ],
    ["Colour", "color", facets?.colors.map((v) => ({ value: v, label: v }))],
    [
      "Plating",
      "plating",
      facets?.platings.map((v) => ({ value: v, label: v })),
    ],
    [
      "Gemstone",
      "gemstone",
      facets?.gemstones.map((v) => ({ value: v.name, label: v.name })),
    ],
    ["Size", "size", facets?.sizes.map((v) => ({ value: v, label: v }))],
    [
      "Customer rating",
      "rating",
      [
        { value: "4", label: "4 stars & above" },
        { value: "3", label: "3 stars & above" },
      ],
    ],
  ] as [string, string, { value: string; label: string }[] | undefined][];
  const active = [...params.entries()].filter(
    ([k]) => !["sort", "page"].includes(k),
  );
  return (
    <main id="main">
      <div className="page-heading">
        <span className="eyebrow">THOUGHTFULLY CHOSEN. DISTINCTLY YOURS.</span>
        <h1>{title}</h1>
        <p>
          {collection?.description ||
            "Considered pieces for everyday moments and everything worth celebrating."}
        </p>
      </div>
      <div className="catalog-page">
        <div className="breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/shop">Jewellery</Link>
          {category && (
            <>
              <span>/</span>
              <span>{category.name}</span>
            </>
          )}
        </div>
        <div className="catalog-toolbar">
          <span>
            {data
              ? `${data.total} beautiful pieces`
              : "Discovering your favourites…"}
          </span>
          <button
            className="filter-toggle"
            onClick={() => setFilters(!filters)}
          >
            <SlidersHorizontal size={15} />
            FILTERS
          </button>
          <div>
            <select
              aria-label="Sort jewellery"
              value={params.get("sort") || "featured"}
              onChange={(e) => change("sort", e.target.value)}
            >
              <option value="featured">The Saphire edit</option>
              <option value="newest">Newest arrivals</option>
              <option value="bestselling">Bestselling</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="rating">Highest rated</option>
            </select>
            <div className="catalog-layout-buttons">
              <button
                onClick={() => setView("grid")}
                className={view === "grid" ? "selected" : ""}
                aria-label="Grid view"
              >
                <Grid2X2 size={17} />
              </button>
              <button
                onClick={() => setView("list")}
                className={view === "list" ? "selected" : ""}
                aria-label="List view"
              >
                <List size={19} />
              </button>
            </div>
          </div>
        </div>
        <div className="catalog-body">
          <aside
            className={`catalog-filters ${filters ? "visible" : ""}`}
            aria-label="Product filters"
          >
            <div className="filter-heading">
              <h2>REFINE YOUR EDIT</h2>
              <button onClick={() => router.push("/shop", { scroll: false })}>
                Reset
              </button>
            </div>
            {groups.map(([label, key, options]) =>
              options?.length ? (
                <div className="filter-group" key={key}>
                  <label htmlFor={`filter-${key}`}>{label}</label>
                  <select
                    id={`filter-${key}`}
                    value={params.get(key) || ""}
                    onChange={(e) => change(key, e.target.value)}
                  >
                    <option value="">
                      All {label.toLowerCase()}
                      {label === "Category" ? " categories" : ""}
                    </option>
                    {options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null,
            )}
            <div className="filter-group">
              <h3>Price range · INR</h3>
              <div className="price-inputs">
                <input
                  type="number"
                  placeholder="Min"
                  min={0}
                  aria-label="Minimum price in rupees"
                  key={`min${params.get("min")}`}
                  defaultValue={
                    params.get("min") ? Number(params.get("min")) / 100 : ""
                  }
                  onBlur={(e) =>
                    change(
                      "min",
                      e.target.value
                        ? String(Math.round(Number(e.target.value) * 100))
                        : "",
                    )
                  }
                />
                <input
                  type="number"
                  placeholder="Max"
                  min={0}
                  aria-label="Maximum price in rupees"
                  key={`max${params.get("max")}`}
                  defaultValue={
                    params.get("max") ? Number(params.get("max")) / 100 : ""
                  }
                  onBlur={(e) =>
                    change(
                      "max",
                      e.target.value
                        ? String(Math.round(Number(e.target.value) * 100))
                        : "",
                    )
                  }
                />
              </div>
            </div>
            <div className="filter-group">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={params.get("available") === "true"}
                  onChange={(e) =>
                    change("available", e.target.checked ? "true" : "")
                  }
                />
                In stock only
              </label>
            </div>
          </aside>
          <div className={`catalog-products ${view === "list" ? "list" : ""}`}>
            {!!active.length && (
              <div className="active-filters">
                {active.map(([k, v]) => (
                  <button key={k} onClick={() => change(k, "")}>
                    {k === "category"
                      ? category?.name || v
                      : k === "collection"
                        ? collection?.name || v
                        : k === "min" || k === "max"
                          ? `${k} ₹${Number(v) / 100}`
                          : v}
                    <X size={11} />
                  </button>
                ))}
              </div>
            )}
            {isLoading ? (
              <Loading label="Curating your edit…" />
            ) : error ? (
              <ErrorState message={error.message} retry={refetch} />
            ) : !data?.products.length ? (
              <Empty
                title="A little too particular?"
                description="Try removing a filter to discover more beautiful possibilities."
              >
                <button className="button" onClick={() => router.push("/shop")}>
                  EXPLORE ALL PIECES
                </button>
              </Empty>
            ) : (
              <>
                <div className="product-grid">
                  {data.products.map((p, i) => (
                    <ProductCard key={p.id} product={p} index={i} />
                  ))}
                </div>
                {data.pages > 1 && (
                  <nav className="pagination" aria-label="Catalog pagination">
                    {Array.from({ length: data.pages }, (_, i) => (
                      <button
                        key={i}
                        className={data.page === i + 1 ? "selected" : ""}
                        aria-current={data.page === i + 1 ? "page" : undefined}
                        onClick={() => {
                          change("page", String(i + 1));
                          window.scrollTo({ top: 300, behavior: "smooth" });
                        }}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </nav>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
