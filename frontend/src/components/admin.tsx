"use client";
import { useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Diamond,
  Package,
  ShoppingBag,
  Users,
  Layers,
  Image as ImageIcon,
  Tag,
  BarChart3,
  Settings,
  LogOut,
  Search,
  Plus,
  Download,
  Menu,
  X,
  ChevronRight,
  ArrowUpRight,
  Star,
  Shield,
  FileText,
  MessageSquare,
  RotateCcw,
  CreditCard,
  Upload,
  Trash2,
  Save,
  ExternalLink,
  Mail,
} from "lucide-react";
import { api, post, patch, money, human } from "@/lib/api";
import type { User, Product, Category, Collection, Order } from "@/lib/types";
import { useUI } from "@/lib/store";
import { Modal, Loading, ErrorState, Empty } from "./ui";
import { Taxonomy, Records, ContentManagement, Reports } from "./admin-records";
import { CsvImport } from "./csv-import";
export type Section =
  | "dashboard"
  | "products"
  | "categories"
  | "collections"
  | "inventory"
  | "orders"
  | "customers"
  | "payments"
  | "returns"
  | "coupons"
  | "reviews"
  | "content"
  | "reports"
  | "staff"
  | "audit"
  | "settings"
  | "support";
const navigation: [Section, string, typeof Diamond, string][] = [
  ["dashboard", "Overview", LayoutDashboard, "analytics"],
  ["products", "Products", Diamond, "products"],
  ["categories", "Categories", Layers, "content"],
  ["collections", "Collections", Layers, "content"],
  ["inventory", "Inventory", Package, "inventory"],
  ["orders", "Orders", ShoppingBag, "orders"],
  ["customers", "Customers", Users, "customers"],
  ["payments", "Payments", CreditCard, "orders"],
  ["returns", "Returns & refunds", RotateCcw, "orders"],
  ["coupons", "Discounts", Tag, "promotions"],
  ["reviews", "Reviews", Star, "reviews"],
  ["content", "Storefront content", ImageIcon, "content"],
  ["reports", "Reports", BarChart3, "analytics"],
  ["support", "Customer support", MessageSquare, "customers"],
  ["staff", "Staff & roles", Shield, "staff"],
  ["audit", "Audit log", FileText, "audit"],
  ["settings", "Settings", Settings, "settings"],
];
const permissions: Record<string, string[]> = {
  SUPER_ADMIN: ["*"],
  SELLER: [
    "analytics",
    "products",
    "content",
    "inventory",
    "orders",
    "customers",
    "promotions",
    "reviews",
    "audit",
  ],
};
export function Admin({ section = "dashboard" }: { section?: string }) {
  const {
    data: user,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["me"],
    queryFn: () => api<User | null>("/auth/me"),
  });
  const [mobile, setMobile] = useState(false);
  const client = useQueryClient();
  const router = useRouter();
  if (isLoading) return <Loading label="Opening your workspace…" />;
  if (error) return <ErrorState message={error.message} />;
  if (!user || !user.roles.some((r) => r.role.name !== "CUSTOMER"))
    return <AdminLogin />;
  const allowed = new Set(
    user.roles.flatMap((r) => permissions[r.role.name] || []),
  );
  const nav = navigation.filter(
    ([, , , action]) => allowed.has("*") || allowed.has(action),
  );
  const selected = navigation.find(([key]) => key === section);
  const title = selected?.[1] || "Overview";
  return (
    <div className="admin-app">
      <aside className={`admin-sidebar ${mobile ? "open" : ""}`}>
        <Link href="/admin" className="admin-wordmark">
          SAPHIRE<span>{user.roles.some((r) => r.role.name === "SUPER_ADMIN") ? "SUPER ADMIN WORKSPACE" : "SELLER WORKSPACE"}</span>
        </Link>
        <button
          className="admin-mobile-close icon-button"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        >
          <X size={20} />
        </button>
        <p className="admin-nav-label">WORKSPACE</p>
        <nav>
          {nav.map(([key, label, Icon]) => (
            <Link
              key={key}
              href={key === "dashboard" ? "/admin" : `/admin/${key}`}
              className={section === key ? "selected" : ""}
              onClick={() => setMobile(false)}
            >
              <Icon size={17} strokeWidth={1.5} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <Link href="/" target="_blank">
            <ExternalLink size={16} />
            Visit storefront
          </Link>
          <button
            onClick={async () => {
              await post("/auth/logout", {});
              client.clear();
              router.push("/admin");
            }}
          >
            <LogOut size={16} />
            Sign out
          </button>
          <div className="admin-user">
            <span>{user.name[0]}</span>
            <div>
              <strong>{user.name}</strong>
              <p>{user.roles.some((r) => r.role.name === "SUPER_ADMIN") ? "Super admin" : "Seller"}</p>
            </div>
          </div>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <button
              className="admin-menu-toggle icon-button"
              aria-label="Open management navigation"
              onClick={() => setMobile(true)}
            >
              <Menu size={21} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{title}</strong>
          </div>
          <div>
            <span className="admin-environment">SAPHIRE COMMERCE</span>
            <Link href="/" className="admin-store-link">
              View store
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </header>
        <main id="main" className="admin-content">
          <div className="admin-page-title">
            <div>
              <span className="admin-kicker">
                YOUR BUSINESS, THOUGHTFULLY MANAGED
              </span>
              <h1>{title}</h1>
              <p>
                {section === "dashboard"
                  ? `Welcome back, ${user.name.split(" ")[0]}. Here’s your store at a glance.`
                  : section === "inventory"
                    ? "Keep every piece accounted for."
                    : section === "orders"
                      ? "Every order is the beginning of a story."
                      : "The details behind a considered shopping experience."}
              </p>
            </div>
            <span className="admin-date">
              {new Date().toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
          </div>
          {selected && !allowed.has("*") && !allowed.has(selected[3]) ? (
            <Empty
              title="A different workspace."
              description="Your role doesn’t have access to this section. Choose an available section from the menu."
            />
          ) : section === "dashboard" ? (
            <Overview />
          ) : section === "products" ? (
            <Products />
          ) : section === "inventory" ? (
            <Inventory />
          ) : section === "orders" ? (
            <Orders />
          ) : section === "content" || section === "settings" ? (
            <ContentManagement settingsOnly={section === "settings"} />
          ) : section === "reports" ? (
            <Reports />
          ) : section === "categories" ||
            section === "collections" ||
            section === "coupons" ? (
            <Taxonomy section={section} />
          ) : (
            <Records section={section as Section} />
          )}
        </main>
        <footer className="admin-footer">
          <span>SAPHIRE MANAGEMENT SUITE</span>
          <span>Considered commerce. Every detail.</span>
        </footer>
      </div>
    </div>
  );
}
function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const user = await post<User>("/auth/login", { email, password });
      if (!user.roles.some((r) => r.role.name !== "CUSTOMER"))
        throw new Error("This account does not have administrative access.");
      await client.invalidateQueries({ queryKey: ["me"] });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main" className="admin-login">
      <div>
        <Link href="/" className="wordmark">
          SAPHIRE
        </Link>
        <p className="eyebrow">THE MANAGEMENT SUITE</p>
        <h1>Welcome to your workspace.</h1>
        <p className="intro">Sign in with your staff account to continue.</p>
        <form className="form-stack" onSubmit={submit}>
          {error && <p className="form-error">{error}</p>}
          <div className="form-field">
            <label htmlFor="admin-email">Staff email</label>
            <input
              id="admin-email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              autoComplete="username"
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
          <button className="button" disabled={busy}>
            {busy ? "SIGNING IN…" : "SIGN IN TO WORKSPACE"}
          </button>
        </form>
        <Link href="/" className="text-link" style={{ marginTop: 25 }}>
          RETURN TO STOREFRONT
        </Link>
      </div>
    </main>
  );
}
function Overview() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => api<any>("/admin/overview"),
  });
  if (isLoading) return <Loading />;
  if (error) return <ErrorState message={error.message} retry={refetch} />;
  if (!data) return null;
  const metrics = [
    [
      "Total revenue",
      money(data.revenue),
      CreditCard,
      "Collected payments, net of cancelled orders",
    ],
    [
      "Orders received",
      data.orders,
      ShoppingBag,
      `${data.pending} awaiting fulfilment`,
    ],
    ["Your customers", data.customers, Users, "Registered customer accounts"],
    [
      "Catalogue pieces",
      data.products,
      Diamond,
      `${data.lowStock} low stock · ${data.outOfStock} out of stock`,
    ],
  ] as const;
  return (
    <>
      <div className="admin-metrics">
        {metrics.map(([label, value, Icon, note]) => (
          <article key={label}>
            <div>
              <span>{label}</span>
              <Icon size={18} strokeWidth={1.5} />
            </div>
            <strong>{value}</strong>
            <p>{note}</p>
          </article>
        ))}
      </div>
      <div className="admin-overview-grid">
        <section className="admin-panel revenue-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Revenue at a glance</h2>
              <p>A closer look at the last 30 days</p>
            </div>
            <span className="admin-pill">30 DAYS</span>
          </div>
          {data.trends.length ? (
            <RevenueChart rows={data.trends} />
          ) : (
            <div className="admin-chart-empty">
              <BarChart3 size={28} strokeWidth={1} />
              <h3>A new story starts here.</h3>
              <p>
                Your revenue chart will appear after your first collected
                payment.
              </p>
              <div className="chart-grid-lines">
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>
          )}
          <div className="admin-chart-stats">
            <div>
              <span>Average order value</span>
              <strong>{money(data.averageOrderValue)}</strong>
            </div>
            <div>
              <span>Delivered orders</span>
              <strong>{data.completed}</strong>
            </div>
            <div>
              <span>Pending fulfilment</span>
              <strong>{data.pending}</strong>
            </div>
          </div>
        </section>
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Inventory watch</h2>
              <p>A little attention, right on time</p>
            </div>
            <Package size={19} strokeWidth={1.3} />
          </div>
          <div className="stock-watch">
            <div>
              <span className="stock-icon amber">
                <Package size={20} />
              </span>
              <div>
                <strong>Running a little low</strong>
                <p>Pieces with 1–5 remaining</p>
              </div>
              <b>{data.lowStock}</b>
            </div>
            <div>
              <span className="stock-icon gray">
                <Diamond size={20} />
              </span>
              <div>
                <strong>Awaiting a restock</strong>
                <p>Currently out of stock</p>
              </div>
              <b>{data.outOfStock}</b>
            </div>
          </div>
          <Link href="/admin/inventory" className="admin-inline-link">
            Manage inventory
            <ChevronRight size={14} />
          </Link>
          <div className="admin-note">
            <ShieldCheckIcon />
            <p>
              Stock is checked again at checkout. Every movement is recorded.
            </p>
          </div>
        </section>
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>The most loved</h2>
              <p>Your bestselling pieces</p>
            </div>
            <Link className="admin-inline-link" href="/admin/products">
              View products
              <ChevronRight size={13} />
            </Link>
          </div>
          {data.topProducts.length ? (
            <div className="admin-ranking">
              {data.topProducts.map((p: any) => (
                <div key={p.name}>
                  <div>
                    <strong>{p.name}</strong>
                    <p>{p.quantity} pieces ordered</p>
                  </div>
                  <span>{money(p.revenue)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="admin-small-empty">
              <Diamond size={25} strokeWidth={1} />
              <h3>Favourites in the making.</h3>
              <p>Real orders will reveal your most loved pieces.</p>
            </div>
          )}
        </section>
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>A few thoughtful shortcuts</h2>
              <p>Keep things moving beautifully</p>
            </div>
          </div>
          <div className="admin-shortcuts">
            {[
              [
                "/admin/products",
                "Add a new piece",
                "Build your next collection",
                Plus,
              ],
              [
                "/admin/orders",
                "Review your orders",
                "Take care of every customer",
                ShoppingBag,
              ],
              [
                "/admin/content",
                "Refresh your storefront",
                "Tell the next chapter",
                ImageIcon,
              ],
            ].map(([href, title, description, Icon]: any) => (
              <Link href={href} key={href}>
                <Icon size={20} strokeWidth={1.4} />
                <div>
                  <strong>{title}</strong>
                  <p>{description}</p>
                </div>
                <ChevronRight size={14} />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
function ShieldCheckIcon() {
  return <Shield size={17} strokeWidth={1.4} />;
}
function RevenueChart({ rows }: { rows: { date: string; revenue: number }[] }) {
  const max = Math.max(...rows.map((r) => r.revenue), 1);
  const points = rows
    .map(
      (r, i) =>
        `${45 + i * (650 / Math.max(1, rows.length - 1))},${205 - (r.revenue / max) * 160}`,
    )
    .join(" ");
  return (
    <div className="admin-chart">
      <svg
        viewBox="0 0 740 250"
        role="img"
        aria-label="Revenue from collected payments in the last 30 days"
      >
        {[45, 85, 125, 165, 205].map((y) => (
          <line
            key={y}
            x1="40"
            x2="700"
            y1={y}
            y2={y}
            stroke="#e8ebe4"
            strokeDasharray="4 4"
          />
        ))}
        <polyline
          points={points}
          fill="none"
          stroke="#285b43"
          strokeWidth="3"
        />
        {rows.map((r, i) => (
          <g key={r.date}>
            <circle
              cx={45 + i * (650 / Math.max(1, rows.length - 1))}
              cy={205 - (r.revenue / max) * 160}
              r="4"
              fill="#285b43"
            >
              <title>
                {r.date}: {money(r.revenue)}
              </title>
            </circle>
            <text
              x={45 + i * (650 / Math.max(1, rows.length - 1))}
              y="236"
              textAnchor="middle"
              fontSize="10"
              fill="#888"
            >
              {r.date.slice(5)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
export function DataTable({
  columns,
  rows,
  render,
  empty = "Nothing here just yet.",
}: {
  columns: string[];
  rows: any[];
  render: (row: any) => React.ReactNode;
  empty?: string;
}) {
  return rows.length ? (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>{rows.map(render)}</tbody>
      </table>
    </div>
  ) : (
    <div className="admin-small-empty">
      <Layers size={27} strokeWidth={1} />
      <h3>{empty}</h3>
      <p>New records will appear here as your store grows.</p>
    </div>
  );
}
function Products() {
  const {
    data: products,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["admin", "products"],
    queryFn: () => api<Product[]>("/admin/products"),
  });
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<Product | null | undefined>(undefined);
  const [selected, setSelected] = useState<string[]>([]);
  const [archive, setArchive] = useState<Product | null>(null);
  const client = useQueryClient();
  const { notify } = useUI();
  const closeEditor = useCallback(() => setEditor(undefined), []);
  const closeArchive = useCallback(() => setArchive(null), []);
  const rows =
    products?.filter((p) =>
      `${p.name} ${p.sku}`.toLowerCase().includes(search.toLowerCase()),
    ) || [];
  async function bulk(published: boolean) {
    try {
      await post("/admin/products/bulk", { ids: selected, published });
      setSelected([]);
      await client.invalidateQueries({ queryKey: ["admin", "products"] });
      notify("Product visibility updated.");
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return (
    <>
      <div className="admin-actionbar">
        <div className="admin-search">
          <Search size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pieces or SKU…"
            aria-label="Search products"
          />
        </div>
        <div>
          <CsvImport />
          <a
            className="admin-button secondary"
            href="/api/admin/export/products"
          >
            <Download size={14} />
            Export CSV
          </a>
          <button className="admin-button" onClick={() => setEditor(null)}>
            <Plus size={15} />
            Add product
          </button>
        </div>
      </div>
      {selected.length > 0 && (
        <div className="admin-bulk">
          <span>{selected.length} selected</span>
          <button onClick={() => bulk(true)}>Publish selected</button>
          <button onClick={() => bulk(false)}>Unpublish selected</button>
        </div>
      )}
      <section className="admin-panel">
        {isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error.message} retry={refetch} />
        ) : (
          <DataTable
            columns={[
              "",
              "Product",
              "Category",
              "Price",
              "Inventory",
              "Status",
              "",
            ]}
            rows={rows}
            render={(p: Product) => (
              <tr key={p.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Select ${p.name}`}
                    checked={selected.includes(p.id)}
                    onChange={(e) =>
                      setSelected((s) =>
                        e.target.checked
                          ? [...s, p.id]
                          : s.filter((id) => id !== p.id),
                      )
                    }
                  />
                </td>
                <td>
                  <div className="admin-product-cell">
                    <img src={p.images[0]?.url} alt="" />
                    <div>
                      <strong>{p.name}</strong>
                      <span>{p.sku}</span>
                    </div>
                  </div>
                </td>
                <td>{p.category.name}</td>
                <td>{money(p.price)}</td>
                <td>
                  {p.variants.reduce(
                    (s, v) => s + (v.inventory?.quantity || 0),
                    0,
                  )}{" "}
                  in stock
                </td>
                <td>
                  <span
                    className={`admin-status ${p.published ? "green" : "gray"}`}
                  >
                    {p.published ? "Published" : "Draft"}
                  </span>
                </td>
                <td>
                  <div className="table-actions">
                    <button onClick={() => setEditor(p)}>Edit</button>
                    <button className="danger" onClick={() => setArchive(p)}>
                      Archive
                    </button>
                  </div>
                </td>
              </tr>
            )}
          />
        )}
      </section>
      {editor !== undefined && (
        <Modal
          title={editor ? "Edit a piece" : "A new piece for your collection"}
          onClose={closeEditor}
          wide
        >
          <ProductEditor
            product={editor || undefined}
            onSaved={() => {
              setEditor(undefined);
              client.invalidateQueries({ queryKey: ["admin", "products"] });
            }}
          />
        </Modal>
      )}
      {archive && (
        <Modal title="Archive this piece?" onClose={closeArchive}>
          <p style={{ fontSize: 13, marginBottom: 25 }}>
            “{archive.name}” will be removed from the storefront. Existing
            orders will keep their original details.
          </p>
          <button
            className="admin-button"
            onClick={async () => {
              try {
                await api(`/admin/products/${archive.id}`, {
                  method: "DELETE",
                });
                setArchive(null);
                await client.invalidateQueries({
                  queryKey: ["admin", "products"],
                });
                notify("Product archived.");
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            Archive product
          </button>
        </Modal>
      )}
    </>
  );
}
function ProductEditor({
  product,
  onSaved,
}: {
  product?: Product;
  onSaved: () => void;
}) {
  const { data: categories } = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: () => api<Category[]>("/admin/categories"),
  });
  const { data: materials } = useQuery({
    queryKey: ["admin", "materials"],
    queryFn: () => api<{ id: string; name: string }[]>("/admin/materials"),
  });
  const { data: collections } = useQuery({
    queryKey: ["admin", "collections"],
    queryFn: () => api<Collection[]>("/admin/collections"),
  });
  const [draft, setDraft] = useState<any>(
    product
      ? {
          ...product,
          price: product.price / 100,
          compareAtPrice: product.compareAtPrice
            ? product.compareAtPrice / 100
            : "",
          collectionIds: product.collections.map((c) => c.id),
          variants: product.variants.map((v) => ({
            ...v,
            price: v.price ? v.price / 100 : "",
            quantity: v.inventory?.quantity || 0,
          })),
        }
      : {
          name: "",
          slug: "",
          sku: `SAP-${Date.now().toString().slice(-7)}`,
          description: "",
          price: "",
          compareAtPrice: "",
          categoryId: "",
          materialId: "",
          plating: "18k gold plated",
          color: "Gold",
          occasion: "Everyday essentials",
          dimensions: "",
          weight: "",
          care: "Keep dry. Avoid perfume and chemicals. Store separately in a soft pouch.",
          published: false,
          featured: false,
          collectionIds: [],
          images: [{ url: "", alt: "", type: "image" }],
          variants: [
            {
              sku: `SAP-${Date.now().toString().slice(-7)}-1`,
              size: "One size",
              color: "Gold",
              price: "",
              quantity: 0,
            },
          ],
        },
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { notify } = useUI();
  const set = (key: string, value: any) =>
    setDraft((d: any) => ({ ...d, [key]: value }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        ...draft,
        categoryId: draft.categoryId || categories?.[0]?.id,
        materialId: draft.materialId || materials?.[0]?.id,
        price: Math.round(Number(draft.price) * 100),
        compareAtPrice:
          draft.compareAtPrice === ""
            ? null
            : Math.round(Number(draft.compareAtPrice) * 100),
        images: draft.images
          .filter((i: any) => i.url)
          .map((i: any) => ({
            url: i.url,
            alt: i.alt || draft.name,
            publicId: i.publicId,
            type: i.type || "image",
          })),
        variants: draft.variants.map((v: any) => ({
          id: v.id,
          sku: v.sku,
          size: v.size,
          color: v.color,
          price:
            v.price === "" || v.price === null
              ? null
              : Math.round(Number(v.price) * 100),
          quantity: Number(v.quantity),
        })),
      };
      if (product) await patch(`/admin/products/${product.id}`, body);
      else await post("/admin/products", body);
      notify("Product saved.");
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function upload(files: FileList | null) {
    if (!files) return;
    setUploading(true);
    setError("");
    try {
      const uploaded: {
        url: string;
        publicId: string;
        alt: string;
        type: string;
      }[] = [];
      for (const file of Array.from(files)) {
        const resourceType = file.type.startsWith("video/") ? "video" : "image";
        if (file.size > (resourceType === "video" ? 50 : 10) * 1024 * 1024)
          throw new Error("Images must be under 10 MB and videos under 50 MB.");
        const signed = await post("/admin/media/sign", { resourceType });
        const form = new FormData();
        form.append("file", file);
        for (const key of [
          "timestamp",
          "folder",
          "allowed_formats",
          "max_file_size",
          "signature",
        ])
          form.append(key, String(signed[key]));
        form.append("api_key", signed.apiKey);
        const response = await fetch(
          `https://api.cloudinary.com/v1_1/${signed.cloudName}/${resourceType}/upload`,
          { method: "POST", body: form },
        );
        const result = await response.json();
        if (!response.ok)
          throw new Error(result.error?.message || "Upload failed.");
        uploaded.push({
          url: result.secure_url,
          publicId: result.public_id,
          alt: draft.name,
          type: resourceType,
        });
      }
      setDraft((d: any) => ({
        ...d,
        images: [...d.images.filter((i: any) => i.url), ...uploaded],
      }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }
  const input = (
    label: string,
    key: string,
    type = "text",
    required = true,
  ) => (
    <div className="form-field">
      <label htmlFor={`product-${key}`}>{label}</label>
      <input
        id={`product-${key}`}
        type={type}
        value={draft[key] ?? ""}
        onChange={(e) => set(key, e.target.value)}
        required={required}
        {...(type === "number" ? { min: 0, step: "0.01" } : {})}
      />
    </div>
  );
  return (
    <form className="admin-editor form-stack" onSubmit={submit}>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="admin-form-heading">PRODUCT DETAILS</div>
      <div className="form-row">
        {input("Product name", "name")}
        {input("URL slug", "slug")}
      </div>
      <div className="form-row">
        {input("SKU", "sku")}
        <div className="form-field">
          <label htmlFor="product-category">Category</label>
          <select
            id="product-category"
            value={draft.categoryId || categories?.[0]?.id || ""}
            onChange={(e) => set("categoryId", e.target.value)}
            required
          >
            {categories?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="form-field">
        <label htmlFor="product-description">
          Description · accurate materials required
        </label>
        <textarea
          id="product-description"
          value={draft.description}
          onChange={(e) => set("description", e.target.value)}
          required
          minLength={20}
        />
      </div>
      <div className="form-row">
        {input("Price · INR", "price", "number")}
        {input(
          "Compare-at price · INR (optional)",
          "compareAtPrice",
          "number",
          false,
        )}
      </div>
      <div className="form-row">
        <div className="form-field">
          <label htmlFor="product-material">Material</label>
          <select
            id="product-material"
            value={draft.materialId || materials?.[0]?.id || ""}
            onChange={(e) => set("materialId", e.target.value)}
            required
          >
            {materials?.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        {input("Plating", "plating")}
      </div>
      <div className="form-row">
        {input("Colour", "color")}
        {input("Occasion", "occasion")}
      </div>
      <div className="form-row">
        {input("Dimensions", "dimensions", "text", false)}
        {input("Weight", "weight", "text", false)}
      </div>
      <div className="form-field">
        <label htmlFor="product-care">Care instructions</label>
        <textarea
          id="product-care"
          value={draft.care}
          onChange={(e) => set("care", e.target.value)}
        />
      </div>
      <div className="admin-form-heading">COLLECTIONS</div>
      <div className="admin-checkbox-grid">
        {collections?.map((c) => (
          <label className="check-label" key={c.id}>
            <input
              type="checkbox"
              checked={draft.collectionIds.includes(c.id)}
              onChange={(e) =>
                set(
                  "collectionIds",
                  e.target.checked
                    ? [...draft.collectionIds, c.id]
                    : draft.collectionIds.filter((id: string) => id !== c.id),
                )
              }
            />
            {c.name}
          </label>
        ))}
      </div>
      <div className="admin-form-heading">PHOTOGRAPHY & MEDIA</div>
      {draft.images.map((image: any, i: number) => (
        <div className="admin-image-row" key={i}>
          {image.url && image.type !== "video" && (
            <img src={image.url} alt="Product preview" />
          )}
          <div className="form-field">
            <label htmlFor={`product-image-${i}`}>
              {image.type === "video" ? "Video" : "Image"} URL · Cloudinary or
              Unsplash
            </label>
            <input
              id={`product-image-${i}`}
              type="text"
              value={image.url}
              onChange={(e) =>
                set(
                  "images",
                  draft.images.map((v: any, j: number) =>
                    j === i ? { ...v, url: e.target.value } : v,
                  ),
                )
              }
            />
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Remove image"
            onClick={() =>
              set(
                "images",
                draft.images.filter((_: any, j: number) => j !== i),
              )
            }
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      <div className="admin-media-actions">
        <button
          className="admin-button secondary"
          type="button"
          onClick={() =>
            set("images", [
              ...draft.images,
              { url: "", alt: draft.name, type: "image" },
            ])
          }
        >
          <Plus size={14} />
          Add image URL
        </button>
        <label className="admin-button secondary">
          <Upload size={14} />
          {uploading ? "Uploading…" : "Upload to Cloudinary"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
            multiple
            hidden
            disabled={uploading}
            onChange={(e) => upload(e.target.files)}
          />
        </label>
      </div>
      <div className="admin-form-heading">VARIANTS & OPENING INVENTORY</div>
      {product && (
        <p className="tax-note">
          Use Inventory to adjust stock on existing variants. Every adjustment
          is recorded.
        </p>
      )}
      {draft.variants.map((v: any, i: number) => (
        <div className="admin-variant-row" key={i}>
          {[
            ["SKU", "sku"],
            ["Size", "size"],
            ["Colour", "color"],
            ["Price · INR (optional)", "price"],
            ["Opening stock", "quantity"],
          ].map(([label, key]) => (
            <div className="form-field" key={key}>
              <label htmlFor={`variant-${i}-${key}`}>{label}</label>
              <input
                id={`variant-${i}-${key}`}
                type={["price", "quantity"].includes(key) ? "number" : "text"}
                min={0}
                step={key === "price" ? "0.01" : "1"}
                value={v[key] ?? ""}
                disabled={key === "quantity" && !!v.id}
                required={key !== "price"}
                onChange={(e) =>
                  set(
                    "variants",
                    draft.variants.map((row: any, j: number) =>
                      j === i ? { ...row, [key]: e.target.value } : row,
                    ),
                  )
                }
              />
            </div>
          ))}
          {!v.id && draft.variants.length > 1 && (
            <button
              type="button"
              className="icon-button"
              aria-label="Remove new variant"
              onClick={() =>
                set(
                  "variants",
                  draft.variants.filter((_: any, j: number) => j !== i),
                )
              }
            >
              <X size={15} />
            </button>
          )}
        </div>
      ))}
      <button
        className="admin-button secondary"
        type="button"
        onClick={() =>
          set("variants", [
            ...draft.variants,
            {
              sku: `${draft.sku}-${draft.variants.length + 1}`,
              size: "One size",
              color: draft.color,
              price: "",
              quantity: 0,
            },
          ])
        }
      >
        Add variant
      </button>
      <div className="admin-form-heading">VISIBILITY & SEARCH</div>
      <div className="form-row">
        {input("SEO title", "seoTitle", "text", false)}
        {input("SEO description", "seoDescription", "text", false)}
      </div>
      <div className="admin-checkbox-grid">
        <label className="check-label">
          <input
            type="checkbox"
            checked={draft.published}
            onChange={(e) => set("published", e.target.checked)}
          />
          Publish on storefront
        </label>
        <label className="check-label">
          <input
            type="checkbox"
            checked={draft.featured}
            onChange={(e) => set("featured", e.target.checked)}
          />
          Feature in the Saphire edit
        </label>
      </div>
      <button className="admin-button" disabled={busy || uploading}>
        <Save size={15} />
        {busy ? "Saving…" : "Save product"}
      </button>
    </form>
  );
}
function Inventory() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "inventory"],
    queryFn: () => api<any[]>("/admin/inventory"),
  });
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<any>(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [history, setHistory] = useState<any>(null);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const { notify } = useUI();
  const close = useCallback(() => setEditing(null), []);
  const closeHistory = useCallback(() => setHistory(null), []);
  async function adjust(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      await post(`/admin/inventory/${editing.id}/adjust`, {
        delta: Number(delta),
        reason,
      });
      await client.invalidateQueries({ queryKey: ["admin", "inventory"] });
      setEditing(null);
      setDelta("");
      setReason("");
      notify("Inventory adjusted and movement recorded.");
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="admin-actionbar">
        <div className="admin-search">
          <Search size={16} />
          <input
            placeholder="Search stock or SKU…"
            aria-label="Search inventory"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <a
          href="/api/admin/export/inventory"
          className="admin-button secondary"
        >
          <Download size={14} />
          Export inventory
        </a>
      </div>
      <section className="admin-panel">
        {isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error.message} retry={refetch} />
        ) : (
          <DataTable
            columns={[
              "Piece / variant",
              "SKU",
              "Available",
              "Reserved",
              "Retail value",
              "Status",
              "Actions",
            ]}
            rows={
              data?.filter((i) =>
                `${i.variant.product.name} ${i.variant.sku}`
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              ) || []
            }
            render={(i) => (
              <tr key={i.id}>
                <td>
                  <strong>{i.variant.product.name}</strong>
                  <small>
                    {i.variant.size} · {i.variant.color}
                  </small>
                </td>
                <td>{i.variant.sku}</td>
                <td>{i.quantity}</td>
                <td>{i.reserved}</td>
                <td>
                  {money(
                    i.quantity * (i.variant.price ?? i.variant.product.price),
                  )}
                </td>
                <td>
                  <span
                    className={`admin-status ${!i.quantity ? "gray" : i.quantity <= i.lowStockThreshold ? "amber" : "green"}`}
                  >
                    {!i.quantity
                      ? "Out of stock"
                      : i.quantity <= i.lowStockThreshold
                        ? "Low stock"
                        : "In stock"}
                  </span>
                </td>
                <td>
                  <div className="table-actions">
                    <button
                      onClick={() => {
                        setFormError("");
                        setEditing(i);
                      }}
                    >
                      Adjust
                    </button>
                    <button onClick={() => setHistory(i)}>History</button>
                  </div>
                </td>
              </tr>
            )}
          />
        )}
      </section>
      {editing && (
        <Modal title={`Adjust ${editing.variant.product.name}`} onClose={close}>
          <form className="form-stack" onSubmit={adjust}>
            {formError && <p className="form-error">{formError}</p>}
            <p style={{ fontSize: 13 }}>
              Current available quantity: <strong>{editing.quantity}</strong>
            </p>
            <div className="form-field">
              <label htmlFor="inventory-delta">
                Quantity change · positive to restock, negative to reduce
              </label>
              <input
                id="inventory-delta"
                type="number"
                value={delta}
                onChange={(e) => setDelta(e.target.value)}
                required
                step="1"
              />
            </div>
            <div className="form-field">
              <label htmlFor="inventory-reason">Reason for adjustment</label>
              <textarea
                id="inventory-reason"
                required
                minLength={5}
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
            <button className="button" disabled={busy}>
              {busy ? "SAVING…" : "RECORD ADJUSTMENT"}
            </button>
          </form>
        </Modal>
      )}
      {history && (
        <Modal title="Stock movement history" onClose={closeHistory}>
          <div className="admin-history">
            {history.movements.map((m: any) => (
              <div key={m.id}>
                <strong>
                  {m.delta > 0 ? "+" : ""}
                  {m.delta} pieces
                </strong>
                <p>{m.reason}</p>
                <time>{new Date(m.createdAt).toLocaleString("en-IN")}</time>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
function Orders() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: () => api<Order[]>("/admin/orders"),
  });
  const { data: transitions } = useQuery({
    queryKey: ["admin", "transitions"],
    queryFn: () => api<Record<string, string[]>>("/admin/orders/transitions"),
  });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<Order | null>(null);
  const [status, setStatus] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const client = useQueryClient();
  const { notify } = useUI();
  const close = useCallback(() => setSelected(null), []);
  async function update(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      await patch(`/admin/orders/${selected!.id}/status`, { status, note });
      await client.invalidateQueries({ queryKey: ["admin", "orders"] });
      setSelected(null);
      notify("Order status updated.");
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function shipment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setFormError("");
    try {
      await post(`/admin/orders/${selected!.id}/shipment`, {
        carrier: f.get("carrier"),
        trackingNumber: f.get("trackingNumber"),
        trackingUrl: f.get("trackingUrl") || undefined,
      });
      await client.invalidateQueries({ queryKey: ["admin", "orders"] });
      notify("Tracking details saved.");
    } catch (e) {
      setFormError((e as Error).message);
    }
  }
  return (
    <>
      <div className="admin-actionbar">
        <div className="admin-search">
          <Search size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search orders"
            placeholder="Search order number or email…"
          />
        </div>
        <div>
          <select
            className="admin-select"
            aria-label="Filter order status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {Object.keys(transitions || {}).map((s) => (
              <option key={s} value={s}>
                {human(s)}
              </option>
            ))}
          </select>
          <a href="/api/admin/export/orders" className="admin-button secondary">
            <Download size={14} />
            Export
          </a>
        </div>
      </div>
      <section className="admin-panel">
        {isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error.message} retry={refetch} />
        ) : (
          <DataTable
            columns={[
              "Order",
              "Customer",
              "Date",
              "Payment",
              "Total",
              "Status",
              "",
            ]}
            rows={
              data?.filter(
                (o) =>
                  (!filter || o.status === filter) &&
                  `${o.number} ${o.email}`
                    .toLowerCase()
                    .includes(search.toLowerCase()),
              ) || []
            }
            empty="Your first order is a new beginning."
            render={(o: Order) => (
              <tr key={o.id}>
                <td>
                  <strong>{o.number}</strong>
                  <small>{o.items.length} pieces</small>
                </td>
                <td>{o.email}</td>
                <td>{new Date(o.createdAt).toLocaleDateString("en-IN")}</td>
                <td>
                  <span
                    className={`admin-status ${o.payment.status === "PAID" ? "green" : "amber"}`}
                  >
                    {human(o.payment.status)}
                  </span>
                  <small>
                    {o.payment.method === "development"
                      ? "Dev simulation"
                      : "Cash on delivery"}
                  </small>
                </td>
                <td>{money(o.total)}</td>
                <td>
                  <span className="admin-status">{human(o.status)}</span>
                </td>
                <td>
                  <button
                    className="admin-edit"
                    onClick={() => {
                      setSelected(o);
                      setStatus(transitions?.[o.status]?.[0] || "");
                      setNote("");
                      setFormError("");
                    }}
                  >
                    Manage
                  </button>
                </td>
              </tr>
            )}
          />
        )}
      </section>
      {selected && (
        <Modal title={selected.number} onClose={close} wide>
          <div className="admin-order-grid">
            <div>
              {selected.items.map((i) => (
                <div className="summary-item" key={i.id}>
                  <img src={i.image} alt={i.name} />
                  <div>
                    <h3>{i.name}</h3>
                    <p>
                      {i.size} · Qty {i.quantity}
                    </p>
                    <strong>{money(i.unitPrice * i.quantity)}</strong>
                  </div>
                </div>
              ))}
              <h3 style={{ fontSize: 25, marginTop: 25 }}>Shipping address</h3>
              <p style={{ fontSize: 12, lineHeight: 1.8, marginTop: 10 }}>
                {selected.address.fullName}
                <br />
                {selected.address.line1}
                <br />
                {selected.address.city}, {selected.address.state}{" "}
                {selected.address.pinCode}
                <br />
                {selected.address.phone}
                <br />
                {selected.email}
              </p>
              <div className="summary-line total">
                <span>Total</span>
                <strong>{money(selected.total)}</strong>
              </div>
              <div className="admin-history">
                {selected.history.map((h) => (
                  <div key={h.id}>
                    <strong>{human(h.status)}</strong>
                    <p>{h.note}</p>
                    <time>{new Date(h.createdAt).toLocaleString("en-IN")}</time>
                  </div>
                ))}
              </div>
            </div>
            <div>
              {formError && (
                <p className="form-error" style={{ marginBottom: 20 }}>
                  {formError}
                </p>
              )}
              {!!transitions?.[selected.status]?.length && (
                <form className="form-stack" onSubmit={update}>
                  <div className="form-field">
                    <label htmlFor="order-status">Next status</label>
                    <select
                      id="order-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      {transitions[selected.status].map((s) => (
                        <option key={s} value={s}>
                          {human(s)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="status-note">Status note · optional</label>
                    <textarea
                      id="status-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      maxLength={500}
                    />
                  </div>
                  <button className="button" disabled={busy}>
                    {busy ? "UPDATING…" : "UPDATE STATUS"}
                  </button>
                </form>
              )}
              <h3 style={{ fontSize: 27, margin: "30px 0 20px" }}>
                Shipment details
              </h3>
              <form className="form-stack" onSubmit={shipment}>
                {[
                  ["Carrier", "carrier"],
                  ["Tracking number", "trackingNumber"],
                  ["Tracking URL · optional", "trackingUrl"],
                ].map(([label, key]) => (
                  <div className="form-field" key={key}>
                    <label htmlFor={`shipment-${key}`}>{label}</label>
                    <input
                      id={`shipment-${key}`}
                      name={key}
                      defaultValue={(selected.shipment as any)?.[key] || ""}
                      required={key !== "trackingUrl"}
                      type={key === "trackingUrl" ? "url" : "text"}
                    />
                  </div>
                ))}
                <button className="button button-outline">
                  SAVE TRACKING DETAILS
                </button>
              </form>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
