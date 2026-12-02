"use client";
import { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Download, Save, BarChart3 } from "lucide-react";
import { api, post, patch, money, human } from "@/lib/api";
import { useUI } from "@/lib/store";
import { Modal, Loading, ErrorState } from "./ui";
import { DataTable } from "./admin";
import { PaymentCollection } from "./payment-collection";
import type { Section } from "./admin";
type Field = {
  key: string;
  label: string;
  type?: string;
  options?: string[];
  required?: boolean;
};
export function Taxonomy({
  section,
}: {
  section: "categories" | "collections" | "coupons";
}) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", section],
    queryFn: () => api<any[]>(`/admin/${section}`),
  });
  const [editing, setEditing] = useState<any | undefined>(undefined);
  const [draft, setDraft] = useState<any>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [subcategory, setSubcategory] = useState<any>(null);
  const client = useQueryClient();
  const { notify } = useUI();
  const close = useCallback(() => setEditing(undefined), []);
  const closeSub = useCallback(() => setSubcategory(null), []);
  const coupon = section === "coupons";
  const fields: Field[] = coupon
    ? [
        { key: "code", label: "Offer code" },
        {
          key: "type",
          label: "Discount type",
          options: ["PERCENT", "FIXED", "FREE_SHIPPING"],
        },
        {
          key: "value",
          label: "Value · percentage or integer paise",
          type: "number",
        },
        { key: "minOrder", label: "Minimum order · paise", type: "number" },
        {
          key: "maxDiscount",
          label: "Maximum discount · paise (optional)",
          type: "number",
          required: false,
        },
        { key: "usageLimit", label: "Total usage limit", type: "number" },
        { key: "expiresAt", label: "Expiry date", type: "date" },
        { key: "firstOrderOnly", label: "First order only", type: "checkbox" },
        { key: "active", label: "Active", type: "checkbox" },
      ]
    : [
        { key: "name", label: "Name" },
        { key: "slug", label: "URL slug" },
        {
          key: "description",
          label: "Description",
          type: "textarea",
          required: false,
        },
        {
          key: "image",
          label: "Image URL · Cloudinary or Unsplash",
          type: "text",
          required: false,
        },
        ...(section === "categories"
          ? [{ key: "position", label: "Display order", type: "number" }]
          : [
              {
                key: "featured",
                label: "Featured collection",
                type: "checkbox",
              },
            ]),
        { key: "active", label: "Active", type: "checkbox" },
      ];
  function edit(record: any) {
    setEditing(record);
    setFormError("");
    setDraft(
      record
        ? { ...record, expiresAt: record.expiresAt?.slice(0, 10) }
        : coupon
          ? {
              code: "",
              type: "PERCENT",
              value: 10,
              minOrder: 0,
              maxDiscount: "",
              usageLimit: 100,
              expiresAt: "",
              firstOrderOnly: false,
              active: true,
            }
          : {
              name: "",
              slug: "",
              description: "",
              image: "",
              position: 0,
              featured: false,
              active: true,
            },
    );
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const body = { ...draft };
      if (!body.image) delete body.image;
      if (coupon && body.maxDiscount === "") body.maxDiscount = null;
      if (editing) await patch(`/admin/${section}/${editing.id}`, body);
      else await post(`/admin/${section}`, body);
      await client.invalidateQueries({ queryKey: ["admin", section] });
      setEditing(undefined);
      notify("Your changes have been saved.");
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="admin-actionbar">
        <span>
          {data?.length || 0} {section}
        </span>
        <button className="admin-button" onClick={() => edit(null)}>
          <Plus size={15} />
          Add{" "}
          {coupon
            ? "discount"
            : section === "categories"
              ? "category"
              : "collection"}
        </button>
      </div>
      <section className="admin-panel">
        {isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error.message} retry={refetch} />
        ) : (
          <DataTable
            columns={
              coupon
                ? ["Code", "Type", "Value", "Usage", "Expires", "Status", ""]
                : [
                    "Name",
                    "Slug",
                    section === "categories" ? "Subcategories" : "Featured",
                    "Status",
                    "",
                  ]
            }
            rows={data || []}
            render={(r) => (
              <tr key={r.id}>
                {coupon ? (
                  <>
                    <td>
                      <strong>{r.code}</strong>
                    </td>
                    <td>{human(r.type)}</td>
                    <td>
                      {r.type === "PERCENT"
                        ? `${r.value}%`
                        : r.type === "FREE_SHIPPING"
                          ? "Free shipping"
                          : money(r.value)}
                    </td>
                    <td>
                      {r.usedCount} / {r.usageLimit}
                    </td>
                    <td>{new Date(r.expiresAt).toLocaleDateString("en-IN")}</td>
                    <td>
                      <span
                        className={`admin-status ${r.active ? "green" : "gray"}`}
                      >
                        {r.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </>
                ) : (
                  <>
                    <td>
                      <strong>{r.name}</strong>
                    </td>
                    <td>{r.slug}</td>
                    <td>
                      {section === "categories"
                        ? r.subcategories?.length
                        : r.featured
                          ? "Yes"
                          : "No"}
                    </td>
                    <td>
                      <span
                        className={`admin-status ${r.active ? "green" : "gray"}`}
                      >
                        {r.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </>
                )}
                <td>
                  <div className="table-actions">
                    <button onClick={() => edit(r)}>Edit</button>
                    {section === "categories" && (
                      <button
                        onClick={() => {
                          setSubcategory(r);
                          setFormError("");
                        }}
                      >
                        Subcategories
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}
          />
        )}
      </section>
      {editing !== undefined && (
        <Modal
          title={`${editing ? "Edit" : "Add"} ${coupon ? "discount" : section === "categories" ? "category" : "collection"}`}
          onClose={close}
        >
          <form className="form-stack" onSubmit={save}>
            {formError && <p className="form-error">{formError}</p>}
            {fields.map((f) =>
              f.type === "checkbox" ? (
                <label className="check-label" key={f.key}>
                  <input
                    type="checkbox"
                    checked={!!draft[f.key]}
                    onChange={(e) =>
                      setDraft((d: any) => ({
                        ...d,
                        [f.key]: e.target.checked,
                      }))
                    }
                  />
                  {f.label}
                </label>
              ) : (
                <div className="form-field" key={f.key}>
                  <label htmlFor={`taxonomy-${f.key}`}>{f.label}</label>
                  {f.options ? (
                    <select
                      id={`taxonomy-${f.key}`}
                      value={draft[f.key] || ""}
                      onChange={(e) =>
                        setDraft((d: any) => ({
                          ...d,
                          [f.key]: e.target.value,
                        }))
                      }
                    >
                      {f.options.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : f.type === "textarea" ? (
                    <textarea
                      id={`taxonomy-${f.key}`}
                      value={draft[f.key] || ""}
                      onChange={(e) =>
                        setDraft((d: any) => ({
                          ...d,
                          [f.key]: e.target.value,
                        }))
                      }
                    />
                  ) : (
                    <input
                      id={`taxonomy-${f.key}`}
                      type={f.type || "text"}
                      value={draft[f.key] ?? ""}
                      min={0}
                      required={f.required !== false}
                      onChange={(e) =>
                        setDraft((d: any) => ({
                          ...d,
                          [f.key]:
                            f.type === "number"
                              ? e.target.value === ""
                                ? ""
                                : Number(e.target.value)
                              : e.target.value,
                        }))
                      }
                    />
                  )}
                </div>
              ),
            )}
            <button className="button" disabled={busy}>
              {busy ? "SAVING…" : "SAVE CHANGES"}
            </button>
          </form>
        </Modal>
      )}
      {subcategory && (
        <Modal title={`${subcategory.name} subcategories`} onClose={closeSub}>
          <div className="admin-tag-list">
            {subcategory.subcategories?.map((s: any) => (
              <span key={s.id}>{s.name}</span>
            ))}
          </div>
          <form
            className="form-stack"
            style={{ marginTop: 25 }}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              setFormError("");
              try {
                await post(
                  `/admin/categories/${subcategory.id}/subcategories`,
                  { name: f.get("name"), slug: f.get("slug") },
                );
                await client.invalidateQueries({
                  queryKey: ["admin", "categories"],
                });
                setSubcategory(null);
                notify("Subcategory added.");
              } catch (e) {
                setFormError((e as Error).message);
              }
            }}
          >
            {formError && <p className="form-error">{formError}</p>}
            <div className="form-field">
              <label htmlFor="subcategory-name">Name</label>
              <input id="subcategory-name" name="name" required minLength={2} />
            </div>
            <div className="form-field">
              <label htmlFor="subcategory-slug">Unique slug</label>
              <input
                id="subcategory-slug"
                name="slug"
                required
                pattern="[a-z0-9-]+"
              />
            </div>
            <button className="button">ADD SUBCATEGORY</button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function Records({ section }: { section: Section }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", section],
    queryFn: () => api<any>(`/admin/${section}`),
  });
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<any>(null);
  const [role, setRole] = useState("CUSTOMER");
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const { notify } = useUI();
  const close = useCallback(() => setDetail(null), []);
  const rows = (section === "staff" ? data?.users : data) || [];
  const filtered = Array.isArray(rows)
    ? rows.filter((r: any) =>
        JSON.stringify(r).toLowerCase().includes(search.toLowerCase()),
      )
    : [];
  async function act(path: string, body: any, method = "PATCH") {
    setBusy(true);
    try {
      await api(path, {
        method,
        body: method === "DELETE" ? undefined : JSON.stringify(body),
      });
      await client.invalidateQueries({ queryKey: ["admin", section] });
      notify("Changes saved.");
      setDetail(null);
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const columns: Record<string, string[]> = {
    customers: ["Customer", "Joined", "Orders", "Status", ""],
    payments: ["Order", "Customer", "Amount", "Method", "Status"],
    returns: ["Order", "Customer", "Reason", "Status", ""],
    reviews: ["Product", "Customer", "Rating", "Review", "Status", ""],
    staff: ["Name", "Email", "Roles", ""],
    audit: ["Date", "Actor", "Action", "Entity", "Record"],
    support: ["Customer", "Subject", "Date", "Status", ""],
  };
  const { data: customerOrders } = useQuery({
    queryKey: ["admin", "customer-orders", detail?.id],
    queryFn: () => api<any[]>(`/admin/customers/${detail.id}/orders`),
    enabled: section === "customers" && !!detail,
  });
  return (
    <>
      <div className="admin-actionbar">
        <div className="admin-search">
          <Search size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${section}…`}
            aria-label={`Search ${section}`}
          />
        </div>
        {section === "customers" && (
          <a
            className="admin-button secondary"
            href="/api/admin/export/customers"
          >
            <Download size={14} />
            Export customers
          </a>
        )}
      </div>
      <section className="admin-panel">
        {isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error.message} retry={refetch} />
        ) : (
          <DataTable
            columns={columns[section] || ["Record"]}
            rows={filtered}
            render={(r) => (
              <tr key={r.id}>
                {section === "customers" ? (
                  <>
                    <td>
                      <strong>{r.name}</strong>
                      <small>{r.email}</small>
                      {r.deletionRequestedAt && (
                        <span className="admin-status amber">
                          Deletion requested
                        </span>
                      )}
                    </td>
                    <td>{new Date(r.createdAt).toLocaleDateString("en-IN")}</td>
                    <td>{r._count?.orders || 0}</td>
                    <td>
                      <span
                        className={`admin-status ${r.active ? "green" : "gray"}`}
                      >
                        {r.active ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button onClick={() => setDetail(r)}>Details</button>
                        <button
                          onClick={() =>
                            act(`/admin/customers/${r.id}`, {
                              active: !r.active,
                            })
                          }
                        >
                          {r.active ? "Disable" : "Enable"}
                        </button>
                      </div>
                    </td>
                  </>
                ) : section === "payments" ? (
                  <>
                    <td>
                      <strong>{r.order.number}</strong>
                    </td>
                    <td>{r.order.email}</td>
                    <td>{money(r.amount)}</td>
                    <td>
                      {r.method === "development"
                        ? "Dev simulation"
                        : human(r.method)}
                    </td>
                    <td>
                      <span
                        className={`admin-status ${r.status === "PAID" ? "green" : "amber"}`}
                      >
                        {human(r.status)}
                      </span>
                      <PaymentCollection payment={r} />
                      {r.refunds?.map((f: any) => (
                        <small key={f.id}>
                          Refund {human(f.status)} · {money(f.amount)}
                        </small>
                      ))}
                    </td>
                  </>
                ) : section === "returns" ? (
                  <>
                    <td>
                      <strong>{r.order.number}</strong>
                      <small>{money(r.order.total)}</small>
                    </td>
                    <td>{r.order.email}</td>
                    <td>{r.reason}</td>
                    <td>
                      <span className="admin-status">{human(r.status)}</span>
                    </td>
                    <td>
                      <div className="table-actions">
                        {r.status === "REQUESTED" && (
                          <>
                            <button
                              disabled={busy}
                              onClick={() =>
                                act(`/admin/returns/${r.id}`, {
                                  status: "APPROVED",
                                })
                              }
                            >
                              Approve
                            </button>
                            <button
                              disabled={busy}
                              onClick={() =>
                                act(`/admin/returns/${r.id}`, {
                                  status: "REJECTED",
                                })
                              }
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {r.status === "APPROVED" && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              act(`/admin/returns/${r.id}`, {
                                status: "RECEIVED",
                              })
                            }
                          >
                            Mark received
                          </button>
                        )}
                      </div>
                    </td>
                  </>
                ) : section === "reviews" ? (
                  <>
                    <td>
                      <strong>{r.product.name}</strong>
                    </td>
                    <td>
                      {r.user.name}
                      <small>
                        {r.verifiedPurchase
                          ? "Verified purchase"
                          : "Unverified purchase"}
                      </small>
                    </td>
                    <td>{"★".repeat(r.rating)}</td>
                    <td>
                      <strong>{r.title}</strong>
                      <small>{r.body}</small>
                    </td>
                    <td>
                      <span
                        className={`admin-status ${r.approved ? "green" : "amber"}`}
                      >
                        {r.approved ? "Published" : "Awaiting moderation"}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          disabled={busy}
                          onClick={() =>
                            act(`/admin/reviews/${r.id}`, {
                              approved: !r.approved,
                            })
                          }
                        >
                          {r.approved ? "Unpublish" : "Approve"}
                        </button>
                        <button disabled={busy} onClick={() => setDetail(r)}>
                          Remove
                        </button>
                      </div>
                    </td>
                  </>
                ) : section === "staff" ? (
                  <>
                    <td>
                      <strong>{r.name}</strong>
                    </td>
                    <td>{r.email}</td>
                    <td>
                      {r.roles.map((v: any) => human(v.role.name)).join(", ")}
                    </td>
                    <td>
                      <button
                        className="admin-edit"
                        onClick={() => {
                          setDetail(r);
                          setRole(r.roles[0]?.role.name || "CUSTOMER");
                        }}
                      >
                        Manage roles
                      </button>
                    </td>
                  </>
                ) : section === "audit" ? (
                  <>
                    <td>{new Date(r.createdAt).toLocaleString("en-IN")}</td>
                    <td>{r.actorId?.slice(-8) || "System"}</td>
                    <td>
                      <strong>{r.action}</strong>
                    </td>
                    <td>{r.entity}</td>
                    <td>{r.entityId || "—"}</td>
                  </>
                ) : section === "support" ? (
                  <>
                    <td>{r.email}</td>
                    <td>
                      <strong>{r.subject}</strong>
                    </td>
                    <td>{new Date(r.createdAt).toLocaleDateString("en-IN")}</td>
                    <td>
                      <span className="admin-status">{human(r.status)}</span>
                    </td>
                    <td>
                      <button
                        className="admin-edit"
                        onClick={() => setDetail(r)}
                      >
                        Open request
                      </button>
                    </td>
                  </>
                ) : (
                  <td>{r.id}</td>
                )}
              </tr>
            )}
          />
        )}
      </section>
      {detail && (
        <Modal
          title={
            section === "staff"
              ? "Manage staff roles"
              : section === "reviews"
                ? "Remove this review?"
                : section === "customers"
                  ? detail.name
                  : detail.subject
          }
          onClose={close}
        >
          {section === "staff" ? (
            <div className="form-stack">
              <p style={{ fontSize: 13 }}>
                Assign the minimum access needed for {detail.email}.
              </p>
              <div className="form-field">
                <label htmlFor="staff-role">Account role</label>
                <select
                  id="staff-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  {data?.roles.map((r: any) => (
                    <option key={r.id} value={r.name}>
                      {human(r.name)}
                    </option>
                  ))}
                </select>
              </div>
              <button
                className="button"
                disabled={busy}
                onClick={() =>
                  act(`/admin/staff/${detail.id}/roles`, { roles: [role] })
                }
              >
                SAVE ROLE
              </button>
            </div>
          ) : section === "reviews" ? (
            <>
              <p style={{ fontSize: 13, marginBottom: 25 }}>
                The submitted review will be permanently removed. Unpublish it
                instead if you’d like to keep a moderation record.
              </p>
              <button
                className="button"
                disabled={busy}
                onClick={() => act(`/admin/reviews/${detail.id}`, {}, "DELETE")}
              >
                REMOVE REVIEW
              </button>
            </>
          ) : section === "customers" ? (
            <>
              <p style={{ fontSize: 13 }}>
                {detail.email}
                <br />
                Verified: {detail.verified ? "Yes" : "No"}
                <br />
                Marketing opt-in: {detail.marketingOptIn ? "Yes" : "No"}
              </p>
              <h3 style={{ fontSize: 28, margin: "25px 0 15px" }}>
                Order history
              </h3>
              {customerOrders?.length ? (
                customerOrders.map((o) => (
                  <div className="summary-line" key={o.id}>
                    <span>
                      {o.number}
                      <br />
                      {human(o.status)}
                    </span>
                    <strong>{money(o.total)}</strong>
                  </div>
                ))
              ) : (
                <p style={{ fontSize: 12, color: "#888" }}>No orders yet.</p>
              )}
            </>
          ) : (
            <>
              <p
                style={{
                  fontSize: 13,
                  whiteSpace: "pre-line",
                  marginBottom: 25,
                }}
              >
                {detail.message}
              </p>
              <p className="tax-note">{detail.email}</p>
              <div className="form-field" style={{ marginTop: 20 }}>
                <label htmlFor="support-status">Request status</label>
                <select
                  id="support-status"
                  defaultValue={detail.status}
                  onChange={(e) =>
                    act(`/admin/support/${detail.id}`, {
                      status: e.target.value,
                    })
                  }
                >
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In progress</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
export function ContentManagement({
  settingsOnly = false,
}: {
  settingsOnly?: boolean;
}) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "content"],
    queryFn: () =>
      api<{ settings: { key: string; value: any }[]; banners: any[] }>(
        "/admin/content",
      ),
  });
  const [editing, setEditing] = useState<any>(null);
  const [value, setValue] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<any | undefined>(undefined);
  const [draft, setDraft] = useState<any>({});
  const client = useQueryClient();
  const { notify } = useUI();
  const close = useCallback(() => setEditing(null), []);
  const closeBanner = useCallback(() => setBanner(undefined), []);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const parsed =
        typeof editing.value === "string" ? value : JSON.parse(value);
      await api(`/admin/content/${editing.key}`, {
        method: "PUT",
        body: JSON.stringify({ value: parsed }),
      });
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "content"] }),
        client.invalidateQueries({ queryKey: ["content"] }),
      ]);
      setEditing(null);
      notify("Storefront content updated.");
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function saveBanner(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      if (banner) await patch(`/admin/banners/${banner.id}`, draft);
      else await post("/admin/banners", draft);
      await client.invalidateQueries({ queryKey: ["admin", "content"] });
      setBanner(undefined);
      notify("Banner saved.");
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error.message} retry={refetch} />
      ) : (
        <>
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>
                  {settingsOnly
                    ? "Shipping & store settings"
                    : "Your brand, in your words"}
                </h2>
                <p>
                  {settingsOnly
                    ? "Delivery pricing, serviceability and payment availability"
                    : "Manage the little details your customers see"}
                </p>
              </div>
            </div>
            <DataTable
              columns={["Content", "Preview", ""]}
              rows={
                data?.settings.filter((s) =>
                  settingsOnly ? s.key === "shipping" : s.key !== "shipping",
                ) || []
              }
              render={(s) => (
                <tr key={s.key}>
                  <td>
                    <strong>{human(s.key.replaceAll("-", "_"))}</strong>
                  </td>
                  <td>
                    <span className="admin-content-preview">
                      {typeof s.value === "string"
                        ? s.value
                        : JSON.stringify(s.value)}
                    </span>
                  </td>
                  <td>
                    <button
                      className="admin-edit"
                      onClick={() => {
                        setEditing(s);
                        setValue(
                          typeof s.value === "string"
                            ? s.value
                            : JSON.stringify(s.value, null, 2),
                        );
                        setFormError("");
                      }}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              )}
            />
          </section>
          {!settingsOnly && (
            <section className="admin-panel" style={{ marginTop: 25 }}>
              <div className="admin-panel-heading">
                <div>
                  <h2>Campaign banners</h2>
                  <p>A new chapter for your homepage</p>
                </div>
                <button
                  className="admin-button"
                  onClick={() => {
                    setBanner(null);
                    setDraft({
                      title: "",
                      subtitle: "",
                      image: "",
                      link: "/shop",
                      active: true,
                      position: 0,
                    });
                    setFormError("");
                  }}
                >
                  <Plus size={14} />
                  Add banner
                </button>
              </div>
              <DataTable
                columns={["Campaign", "Link", "Status", ""]}
                rows={data?.banners || []}
                render={(b) => (
                  <tr key={b.id}>
                    <td>
                      <strong>{b.title}</strong>
                      <small>{b.subtitle}</small>
                    </td>
                    <td>{b.link}</td>
                    <td>
                      <span className="admin-status">
                        {b.active ? "Active" : "Hidden"}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          onClick={() => {
                            setBanner(b);
                            setDraft(b);
                            setFormError("");
                          }}
                        >
                          Edit
                        </button>
                        <button
                          onClick={async () => {
                            try {
                              await patch(`/admin/banners/${b.id}`, {
                                active: !b.active,
                              });
                              await client.invalidateQueries({
                                queryKey: ["admin", "content"],
                              });
                            } catch (e) {
                              notify((e as Error).message);
                            }
                          }}
                        >
                          {b.active ? "Hide" : "Show"}
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              />
            </section>
          )}
        </>
      )}
      {editing && (
        <Modal
          title={`Edit ${human(editing.key.replaceAll("-", "_"))}`}
          onClose={close}
          wide
        >
          <form className="form-stack" onSubmit={save}>
            {formError && <p className="form-error">{formError}</p>}
            {editing.key === "hero" ? (
              <>
                {Object.entries(JSON.parse(value)).map(([key, val]) => (
                  <div className="form-field" key={key}>
                    <label htmlFor={`hero-${key}`}>{human(key)}</label>
                    {["title", "description"].includes(key) ? (
                      <textarea
                        id={`hero-${key}`}
                        value={String(val)}
                        onChange={(e) =>
                          setValue((v) =>
                            JSON.stringify(
                              { ...JSON.parse(v), [key]: e.target.value },
                              null,
                              2,
                            ),
                          )
                        }
                      />
                    ) : (
                      <input
                        id={`hero-${key}`}
                        value={String(val)}
                        onChange={(e) =>
                          setValue((v) =>
                            JSON.stringify(
                              { ...JSON.parse(v), [key]: e.target.value },
                              null,
                              2,
                            ),
                          )
                        }
                      />
                    )}
                  </div>
                ))}
              </>
            ) : (
              <div className="form-field">
                <label htmlFor="content-value">
                  {typeof editing.value === "string"
                    ? "Storefront text"
                    : "Configuration · valid JSON"}
                </label>
                <textarea
                  id="content-value"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  style={{
                    minHeight: 300,
                    fontFamily:
                      typeof editing.value === "string"
                        ? "inherit"
                        : "monospace",
                  }}
                  required
                />
              </div>
            )}
            <button className="button" disabled={busy}>
              {busy ? "SAVING…" : "SAVE CONTENT"}
            </button>
          </form>
        </Modal>
      )}
      {banner !== undefined && (
        <Modal
          title={banner ? "Edit campaign banner" : "A new campaign"}
          onClose={closeBanner}
        >
          <form className="form-stack" onSubmit={saveBanner}>
            {formError && <p className="form-error">{formError}</p>}
            {[
              ["Title", "title"],
              ["Subtitle", "subtitle"],
              ["Image URL", "image"],
              ["Destination path", "link"],
              ["Display order", "position"],
            ].map(([label, key]) => (
              <div className="form-field" key={key}>
                <label htmlFor={`banner-${key}`}>{label}</label>
                <input
                  id={`banner-${key}`}
                  value={draft[key] ?? ""}
                  type={
                    key === "position"
                      ? "number"
                      : key === "image"
                        ? "text"
                        : "text"
                  }
                  onChange={(e) =>
                    setDraft((d: any) => ({
                      ...d,
                      [key]:
                        key === "position"
                          ? Number(e.target.value)
                          : e.target.value,
                    }))
                  }
                  required
                />
              </div>
            ))}
            <label className="check-label">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) =>
                  setDraft((d: any) => ({ ...d, active: e.target.checked }))
                }
              />
              Display on storefront
            </label>
            <button className="button" disabled={busy}>
              {busy ? "SAVING…" : "SAVE BANNER"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function Reports() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => api<any>("/admin/overview"),
  });
  const [period, setPeriod] = useState("day");
  const { data: report, error: reportError } = useQuery({
    queryKey: ["admin", "report", period],
    queryFn: () => api<any>(`/admin/reports?period=${period}`),
  });
  return (
    <>
      <div className="admin-actionbar">
        <select
          className="admin-select"
          aria-label="Report period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option value="day">Daily report</option>
          <option value="week">Weekly report</option>
          <option value="month">Monthly report</option>
        </select>
        <div>
          <a className="admin-button secondary" href="/api/admin/export/orders">
            <Download size={14} />
            Orders CSV
          </a>
          <button
            className="admin-button secondary"
            onClick={() => window.print()}
          >
            <Download size={14} />
            Print / save PDF
          </button>
        </div>
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error.message} retry={refetch} />
      ) : (
        <div className="admin-overview-grid">
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Category performance</h2>
                <p>Based on recorded orders</p>
              </div>
            </div>
            <DataTable
              columns={["Category", "Pieces ordered", "Order value"]}
              rows={data?.categoryPerformance || []}
              render={(r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td>{r.quantity}</td>
                  <td>{money(r.revenue)}</td>
                </tr>
              )}
            />
          </section>
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Order distribution</h2>
                <p>Every stage of your order journey</p>
              </div>
            </div>
            <DataTable
              columns={["Status", "Orders"]}
              rows={data?.statuses || []}
              render={(r) => (
                <tr key={r.status}>
                  <td>{human(r.status)}</td>
                  <td>{r._count._all}</td>
                </tr>
              )}
            />
          </section>
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Sales over time</h2>
                <p>
                  Collected payments, excluding cancelled and refunded orders
                </p>
              </div>
            </div>
            {reportError ? (
              <ErrorState message={reportError.message} />
            ) : (
              <DataTable
                columns={["Period", "Revenue", "Orders"]}
                rows={report?.sales || []}
                render={(r) => (
                  <tr key={r.period}>
                    <td>{r.period}</td>
                    <td>{money(r.revenue)}</td>
                    <td>{r.orders}</td>
                  </tr>
                )}
              />
            )}
          </section>
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Customer & offer insights</h2>
                <p>Derived from your store’s activity</p>
              </div>
            </div>
            <div className="admin-report-stats">
              <p>
                Customers with repeat orders
                <strong>{report?.repeatCustomers ?? "—"}</strong>
              </p>
              <p>
                Discounts applied
                <strong>{money(report?.discounts || 0)}</strong>
              </p>
              <p>
                Inventory retail value
                <strong>{money(report?.inventoryValue || 0)}</strong>
              </p>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
