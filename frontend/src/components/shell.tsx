"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  UserRound,
  Heart,
  ShoppingBag,
  Menu,
  X,
  ChevronDown,
  Minus,
  Plus,
  Trash2,
  ShieldCheck,
  Truck,
  Gift,
  Check,
  Instagram,
} from "lucide-react";
import { api, post, patch, money } from "@/lib/api";
import type {
  Cart,
  Catalog,
  Category,
  Content,
  Product,
  User,
} from "@/lib/types";
import { useUI } from "@/lib/store";
import { Modal, Loading, ErrorState, Empty, Toast } from "./ui";
import { ProductCard } from "./product-card";
import { ProductPurchase } from "./product-detail";
export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin") || pathname === "/account")
    return (
      <>
        {children}
        <Toast />
      </>
    );
  return (
    <>
      <Header />
      {children}
      <Footer />
      <BagDrawer />
      <SearchModal />
      <QuickView />
      <Toast />
    </>
  );
}
function Header() {
  const [menu, setMenu] = useState(false);
  const [mega, setMega] = useState<string | null>(null);
  const pathname = usePathname();
  const { openBag, setSearch } = useUI();
  const { data: content } = useQuery({
    queryKey: ["content"],
    queryFn: () => api<Content>("/content"),
  });
  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api<Category[]>("/categories"),
  });
  const { data: cart } = useQuery({
    queryKey: ["cart"],
    queryFn: () => api<Cart>("/cart"),
  });
  const { data: user } = useQuery({
    queryKey: ["me"],
    queryFn: () => api<User | null>("/auth/me"),
  });
  const { data: wishlist } = useQuery({
    queryKey: ["wishlist"],
    queryFn: () => api<any[]>("/wishlist"),
    enabled: !!user,
  });
  useEffect(() => {
    setMenu(false);
    setMega(null);
  }, [pathname]);
  const nav = [
    ["Home", "/"],
    ["New Arrivals", "/shop?sort=newest"],
    ["Jewellery", "/shop"],
    ["Accessories", "/shop?category=accessories"],
    ["Collections", "/collections"],
    ["Gifting", "/gifting"],
    ["Our Story", "/about"],
  ];
  return (
    <>
      <div className="announcement">
        <span>
          {content?.settings.announcement ||
            "Thoughtfully crafted. Beautifully yours."}
        </span>
        <span className="announcement-star">✧</span>
      </div>
      <header className="site-header" onMouseLeave={() => setMega(null)}>
        <div className="masthead">
          <div className="header-location">
            <span>INDIA · INR ₹</span>
            <ChevronDown size={12} />
          </div>
          <button
            className="mobile-menu icon-button"
            aria-label="Open navigation"
            onClick={() => setMenu(true)}
          >
            <Menu size={23} />
          </button>
          <Link className="wordmark" href="/">
            SAPHIRE<span>JEWELLERY & ACCESSORIES</span>
          </Link>
          <div className="header-icons">
            <button
              className="icon-button"
              aria-label="Search jewellery"
              onClick={() => setSearch(true)}
            >
              <Search size={21} strokeWidth={1.3} />
            </button>
            <Link
              className="icon-button account-icon"
              href={user ? "/account" : "/login"}
              aria-label="My account"
            >
              <UserRound size={21} strokeWidth={1.3} />
            </Link>
            <Link
              className="icon-button wishlist-icon"
              href="/wishlist"
              aria-label={`Wishlist, ${wishlist?.length || 0} items`}
            >
              <Heart size={21} strokeWidth={1.3} />
              {!!wishlist?.length && (
                <span className="count">{wishlist.length}</span>
              )}
            </Link>
            <button
              className="icon-button"
              aria-label={`Shopping bag, ${cart?.items.reduce((s, i) => s + i.quantity, 0) || 0} items`}
              onClick={openBag}
            >
              <ShoppingBag size={21} strokeWidth={1.3} />
              <span className="bag-count">
                {cart?.items.reduce((s, i) => s + i.quantity, 0) || 0}
              </span>
            </button>
          </div>
        </div>
        <nav className="desktop-nav" aria-label="Main navigation">
          {nav.map(([label, href]) => (
            <Link
              key={label}
              href={href}
              className={pathname === href ? "active" : ""}
              onMouseEnter={() =>
                setMega(
                  label === "Jewellery"
                    ? "jewellery"
                    : label === "Collections"
                      ? "collections"
                      : null,
                )
              }
              onFocus={() =>
                setMega(label === "Jewellery" ? "jewellery" : null)
              }
            >
              {label}
              {["Jewellery", "Collections"].includes(label) && (
                <ChevronDown size={11} />
              )}
            </Link>
          ))}
        </nav>
        {mega && (
          <div className="mega-menu">
            <div className="mega-columns">
              {mega === "jewellery" ? (
                categories?.slice(0, 4).map((category) => (
                  <div key={category.id}>
                    <Link
                      className="mega-title"
                      href={`/shop?category=${category.slug}`}
                    >
                      {category.name}
                    </Link>
                    {category.subcategories.slice(0, 5).map((sub) => (
                      <Link
                        key={sub.id}
                        href={`/shop?category=${category.slug}&subcategory=${sub.slug}`}
                      >
                        {sub.name}
                      </Link>
                    ))}
                  </div>
                ))
              ) : (
                <>
                  <div>
                    <p className="eyebrow">A WORLD OF SAPHIRE</p>
                    <Link href="/collections">Discover all collections</Link>
                    <Link href="/shop?collection=the-emerald-edit">
                      The Emerald Edit
                    </Link>
                    <Link href="/shop?collection=the-pearl-collection">
                      The Pearl Collection
                    </Link>
                    <Link href="/shop?collection=the-golden-hour">
                      The Golden Hour
                    </Link>
                  </div>
                  <div className="mega-feature">
                    <h3>Pieces with a point of view.</h3>
                    <p>Find your next signature.</p>
                    <Link href="/shop">Explore jewellery</Link>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </header>
      {menu && (
        <Modal title="Explore Saphire" onClose={() => setMenu(false)}>
          <nav className="mobile-nav">
            {nav.map(([label, href]) => (
              <Link key={label} href={href} onClick={() => setMenu(false)}>
                {label}
              </Link>
            ))}
            <Link href="/account">My account</Link>
            <Link href="/wishlist">Wishlist</Link>
          </nav>
        </Modal>
      )}
    </>
  );
}
function Footer() {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const { notify } = useUI();
  async function subscribe(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      const r = await post("/newsletter", { email, consent });
      notify(r.message);
      setEmail("");
      setConsent(false);
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <section className="newsletter">
        <div>
          <span className="eyebrow">LET’S STAY CLOSE</span>
          <h2>
            A little inspiration.
            <br />A touch of Saphire.
          </h2>
          <p>
            New collections, thoughtful stories, and little luxuries. Just for
            you.
          </p>
        </div>
        <form onSubmit={subscribe}>
          <div className="newsletter-input">
            <input
              type="email"
              aria-label="Email address for newsletter"
              placeholder="Your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <button type="submit" disabled={pending}>
              {pending ? "JOINING…" : "JOIN THE CIRCLE"}
            </button>
          </div>
          <label className="consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              required
            />
            I’d like to receive collection news and offers.{" "}
            <Link href="/privacy-policy">Privacy policy</Link>
          </label>
        </form>
      </section>
      <footer className="footer">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link className="wordmark" href="/">
              SAPHIRE
            </Link>
            <p>
              Timeless Elegance.
              <br />
              Distinctly Yours.
            </p>
            <span className="footer-small">
              CONTEMPORARY JEWELLERY & ACCESSORIES
            </span>
          </div>
          <div>
            <h3>EXPLORE</h3>
            <Link href="/shop">All jewellery</Link>
            <Link href="/shop?sort=newest">New arrivals</Link>
            <Link href="/collections">Our collections</Link>
            <Link href="/gifting">The art of gifting</Link>
            <Link href="/about">Our story</Link>
          </div>
          <div>
            <h3>HERE FOR YOU</h3>
            <Link href="/contact">Contact us</Link>
            <Link href="/faq">Frequently asked questions</Link>
            <Link href="/shipping-policy">Shipping & delivery</Link>
            <Link href="/return-policy">Returns & exchanges</Link>
            <Link href="/size-guide">Find your size</Link>
          </div>
          <div>
            <h3>THE FINER DETAILS</h3>
            <Link href="/jewellery-care">Jewellery care</Link>
            <Link href="/account">Your account</Link>
            <Link href="/account?tab=orders">Your orders</Link>
            <Link href="/privacy-policy">Privacy policy</Link>
            <Link href="/terms-and-conditions">Terms & conditions</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} Saphire. All rights reserved.
          </span>
          <span>DESIGNED TO BE CHERISHED.</span>
          <span>INDIA · INR ₹</span>
        </div>
      </footer>
    </>
  );
}
function BagDrawer() {
  const { bagOpen, closeBag, notify } = useUI();
  const client = useQueryClient();
  const {
    data: cart,
    isLoading,
    error,
    refetch,
  } = useQuery({ queryKey: ["cart"], queryFn: () => api<Cart>("/cart") });
  const [busy, setBusy] = useState<string | null>(null);
  const close = useCallback(() => closeBag(), [closeBag]);
  async function update(id: string, quantity: number) {
    setBusy(id);
    try {
      await (quantity
        ? patch(`/cart/items/${id}`, { quantity })
        : api(`/cart/items/${id}`, { method: "DELETE" }));
      await client.invalidateQueries({ queryKey: ["cart"] });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  if (!bagOpen) return null;
  return (
    <div className="drawer-wrap">
      <div className="drawer-shade" onClick={close} />
      <aside
        className="bag-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Your shopping bag"
      >
        <div className="drawer-heading">
          <h2>
            Your bag <span>({cart?.items.length || 0})</span>
          </h2>
          <button
            className="icon-button"
            aria-label="Close bag"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error.message} retry={refetch} />
        ) : !cart?.items.length ? (
          <Empty
            title="Something beautiful awaits."
            description="Your bag is waiting for a piece you’ll love."
          >
            <Link href="/shop" className="button" onClick={close}>
              EXPLORE JEWELLERY
            </Link>
          </Empty>
        ) : (
          <>
            <p className="bag-shipping">
              <Truck size={16} />
              {cart.totals.subtotal >= 299900
                ? "Your order qualifies for complimentary shipping."
                : `${money(Math.max(0, 299900 - cart.totals.subtotal))} away from complimentary shipping.`}
            </p>
            <div className="bag-items">
              {cart.items.map((item) => (
                <div className="bag-item" key={item.id}>
                  <img
                    src={item.variant.product.images[0]?.url}
                    alt={item.variant.product.name}
                  />
                  <div>
                    <p className="eyebrow">
                      {item.variant.product.material.name}
                    </p>
                    <Link
                      href={`/product/${item.variant.product.slug}`}
                      onClick={close}
                    >
                      <h3>{item.variant.product.name}</h3>
                    </Link>
                    <p>
                      {item.variant.size} · {item.variant.color}
                    </p>
                    <strong>
                      {money(
                        (item.variant.price ?? item.variant.product.price) *
                          item.quantity,
                      )}
                    </strong>
                    <div className="bag-item-controls">
                      <div className="quantity-control">
                        <button
                          disabled={busy === item.id || item.quantity <= 1}
                          onClick={() => update(item.id, item.quantity - 1)}
                          aria-label={`Decrease ${item.variant.product.name} quantity`}
                        >
                          <Minus size={12} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          disabled={busy === item.id || item.quantity >= 10}
                          onClick={() => update(item.id, item.quantity + 1)}
                          aria-label={`Increase ${item.variant.product.name} quantity`}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <button
                        className="icon-button"
                        disabled={busy === item.id}
                        onClick={() => update(item.id, 0)}
                        aria-label={`Remove ${item.variant.product.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="bag-summary">
              <div>
                <span>Subtotal</span>
                <strong>{money(cart.totals.subtotal)}</strong>
              </div>
              <p>Taxes included. Shipping and offers calculated at checkout.</p>
              <Link href="/checkout" onClick={close} className="button">
                CONTINUE TO CHECKOUT
              </Link>
              <Link href="/bag" onClick={close} className="text-link">
                VIEW YOUR BAG
              </Link>
              <span className="secure-note">
                <ShieldCheck size={15} />
                Thoughtfully packed. Securely handled.
              </span>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
function SearchModal() {
  const { searchOpen, setSearch } = useUI();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(timeout);
  }, [q]);
  const { data, isFetching, error } = useQuery({
    queryKey: ["search", debounced],
    queryFn: () =>
      api<Catalog>(`/products?q=${encodeURIComponent(debounced)}&limit=4`),
    enabled: searchOpen && debounced.length > 1,
  });
  const close = useCallback(() => setSearch(false), [setSearch]);
  if (!searchOpen) return null;
  return (
    <Modal title="Find your next favourite." onClose={close} wide>
      <form action="/shop" onSubmit={close} className="search-form">
        <Search size={22} />
        <input
          name="q"
          autoFocus
          placeholder="Search rings, pearls, something special…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search products"
        />
        <button className="button" type="submit">
          SEARCH
        </button>
      </form>
      {isFetching ? (
        <Loading label="Finding your favourites…" />
      ) : error ? (
        <ErrorState message={error.message} />
      ) : data ? (
        <>
          <p className="search-results-label">{data.total} pieces found</p>
          <div className="search-results">
            {data.products.map((p) => (
              <Link href={`/product/${p.slug}`} key={p.id} onClick={close}>
                <img src={p.images[0]?.url} alt={p.name} />
                <div>
                  <h3>{p.name}</h3>
                  <p>{p.material.name}</p>
                  <strong>{money(p.price)}</strong>
                </div>
              </Link>
            ))}
          </div>
          {!data.total && (
            <Empty
              title="A different kind of treasure hunt."
              description="Try a material, category, or a shorter search."
            />
          )}
        </>
      ) : (
        <div className="search-popular">
          <span className="eyebrow">A LITTLE INSPIRATION</span>
          {["Earrings", "Pearl", "Ring", "Gold"].map((s) => (
            <button className="text-link" key={s} onClick={() => setQ(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
function QuickView() {
  const { quickView, setQuickView } = useUI();
  const {
    data: product,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["product", quickView],
    queryFn: () => api<Product>(`/products/${quickView}`),
    enabled: !!quickView,
  });
  const close = useCallback(() => setQuickView(null), [setQuickView]);
  if (!quickView) return null;
  return (
    <Modal title="A closer look" onClose={close} wide>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error.message} />
      ) : product ? (
        <div className="quick-view">
          <img src={product.images[0]?.url} alt={product.name} />
          <ProductPurchase product={product} compact onAdded={close} />
        </div>
      ) : null}
    </Modal>
  );
}
