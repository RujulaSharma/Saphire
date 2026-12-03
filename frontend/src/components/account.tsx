"use client";
import { useState, useCallback, useEffect } from "react";
import { authDestination } from "@/lib/auth-destination";
import Link from "next/link";
import { LayoutDashboard, UserRound, MapPin, ShoppingBag, RotateCcw, Bell, LockKeyhole, Heart, ArrowUpRight, LogOut } from "lucide-react";
import { useSearchParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post, patch, money, human } from "@/lib/api";
import type { User, Address, Order } from "@/lib/types";
import { useUI } from "@/lib/store";
import { Loading, Empty, ErrorState, Modal } from "./ui";
import { AddressForm } from "./address-form";
export function Account() {
  const params = useSearchParams();
  const tab = params.get("tab") || "overview";
  const router = useRouter();
  const client = useQueryClient();
  const { notify } = useUI();
  const {
    data: user,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["me"],
    queryFn: () => api<User | null>("/auth/me"),
  });
  const { data: orders, error: ordersError } = useQuery({
    queryKey: ["orders"],
    queryFn: () => api<Order[]>("/orders"),
    enabled: !!user,
  });
  const { data: addresses, error: addressError } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => api<Address[]>("/addresses"),
    enabled: !!user,
  });
  const { data: notifications, error: noticeError } = useQuery({
    queryKey: ["notifications"],
    queryFn: () =>
      api<
        {
          id: string;
          title: string;
          body: string;
          read: boolean;
          createdAt: string;
        }[]
      >("/notifications"),
    enabled: !!user,
  });
  const [editing, setEditing] = useState<Address | null | undefined>(undefined);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const closeAddress = useCallback(() => setEditing(undefined), []);
  const closeDelete = useCallback(() => setDeleting(false), []);
  const staff = !!user && authDestination(user, null) === "/admin";
  useEffect(() => {
    if (staff) router.replace("/admin");
  }, [staff, router]);
  if (isLoading || staff)
    return (
      <main id="main">
        <Loading />
      </main>
    );
  if (error)
    return (
      <main id="main">
        <ErrorState message={error.message} />
      </main>
    );
  if (!user)
    return (
      <main id="main">
        <Empty
          title="Your own little corner of Saphire."
          description="Sign in to see your orders, saved addresses and personal details."
        >
          <Link className="button" href="/login?next=/account">
            SIGN IN
          </Link>
        </Empty>
      </main>
    );
  async function logout() {
    await post("/auth/logout", {});
    client.clear();
    router.push("/");
  }
  async function saveAddress(address: Address) {
    const { id, ...body } = address;
    if (id) await patch(`/addresses/${id}`, body);
    else await post("/addresses", body);
    await client.invalidateQueries({ queryKey: ["addresses"] });
    setEditing(undefined);
    notify("Your address has been saved.");
  }
  async function removeAddress(id: string) {
    try {
      await api(`/addresses/${id}`, { method: "DELETE" });
      await client.invalidateQueries({ queryKey: ["addresses"] });
      notify("Address removed.");
    } catch (e) {
      notify((e as Error).message);
    }
  }
  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget);
    try {
      await patch("/auth/profile", {
        name: form.get("name"),
        phone: form.get("phone"),
        marketingOptIn: form.get("marketingOptIn") === "on",
      });
      await client.invalidateQueries({ queryKey: ["me"] });
      notify("Your details have been updated.");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function password(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget);
    try {
      const r = await post("/auth/change-password", {
        currentPassword: form.get("currentPassword"),
        password: form.get("password"),
      });
      notify(r.message);
      (e.target as HTMLFormElement).reset();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main" className="customer-workspace">
      <div className="customer-topbar"><span>Your account <span aria-hidden="true">／</span> {tab === "overview" ? "Overview" : human(tab)}</span><Link href="/shop">Visit storefront <ArrowUpRight size={16} /></Link></div>
      <div className="page-heading">
        <span className="eyebrow">YOUR SAPHIRE CIRCLE</span>
        <h1>Hello, {user.name.split(" ")[0]}.</h1>
        <p>A little space for everything that’s yours.</p>
      </div>
      <div className="account-layout">
        <nav className="account-nav" aria-label="Account navigation">
          <Link href="/" className="customer-brand">SAPHIRE<small>YOUR PERSONAL COLLECTION</small></Link>
          <span className="customer-nav-label">MY ACCOUNT</span>
          {[
            ["overview", "Your overview"],
            ["profile", "Personal details"],
            ["addresses", "Saved addresses"],
            ["orders", "Your orders"],
            ["returns", "Returns"],
            ["notifications", "Notifications"],
            ["password", "Password & privacy"],
          ].map(([value, label]) => (
            <button
              key={value}
              onClick={() =>
                router.push(`/account?tab=${value}`, { scroll: false })
              }
              className={tab === value ? "selected" : ""}
            >
              {(() => { const Icon = ({ overview: LayoutDashboard, profile: UserRound, addresses: MapPin, orders: ShoppingBag, returns: RotateCcw, notifications: Bell, password: LockKeyhole } as Record<string, typeof Heart>)[value]; return <Icon size={18} strokeWidth={1.4} />; })()} {label}
            </button>
          ))}
          <Link href="/wishlist"><Heart size={18} strokeWidth={1.4} />Your wishlist</Link>
          {user.roles.some((r) => r.role.name !== "CUSTOMER") && (
            <Link href="/admin">Administration</Link>
          )}
          <Link href="/shop" className="customer-store-link"><ArrowUpRight size={18} />Visit storefront</Link>
          <button onClick={logout}><LogOut size={18} />Sign out</button>
          <div className="customer-identity"><span>{user.name.charAt(0)}</span><div>{user.name}<small>{user.verified ? "Verified member" : "Member"}</small></div></div>
        </nav>
        <section className="account-content">
          {tab === "overview" ? (
            <>
              <h2>Everything, beautifully in place.</h2>
              <p className="intro">
                Keep your favourites close and your details up to date.
              </p>
              <div className="account-stats">
                <Link href="/account?tab=orders" className="account-stat">
                  <strong>{orders?.length ?? "—"}</strong>
                  <span>Your orders <ShoppingBag size={19} /></span>
                </Link>
                <Link href="/account?tab=addresses" className="account-stat">
                  <strong>{addresses?.length ?? "—"}</strong>
                  <span>Saved addresses <MapPin size={19} /></span>
                </Link>
                <Link
                  href="/account?tab=notifications"
                  className="account-stat"
                >
                  <strong>
                    {notifications?.filter((n) => !n.read).length ?? "—"}
                  </strong>
                  <span>New updates <Bell size={19} /></span>
                </Link>
              </div>
              {!user.verified && (
                <p className="form-success">
                  Your verification email is waiting in your inbox. In local
                  development, emails are queued until SMTP is configured.
                </p>
              )}
              <h2 style={{ marginTop: 35 }}>Your latest chapter.</h2>
              {ordersError ? (
                <ErrorState message={ordersError.message} />
              ) : orders?.length ? (
                <OrderCard order={orders[0]} />
              ) : (
                <Empty
                  title="A beautiful first awaits."
                  description="When you place your first order, you’ll find it here."
                >
                  <Link href="/shop" className="button">
                    DISCOVER SAPHIRE
                  </Link>
                </Empty>
              )}
            </>
          ) : tab === "profile" ? (
            <>
              <h2>The details that make you, you.</h2>
              <p className="intro">Your email: {user.email}</p>
              <form className="form-stack" onSubmit={saveProfile}>
                <div className="form-field">
                  <label htmlFor="profile-name">Full name</label>
                  <input
                    id="profile-name"
                    name="name"
                    defaultValue={user.name}
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="profile-phone">Phone number</label>
                  <input
                    id="profile-phone"
                    name="phone"
                    defaultValue={user.phone || ""}
                    type="tel"
                  />
                </div>
                <label className="check-label">
                  <input
                    name="marketingOptIn"
                    type="checkbox"
                    defaultChecked={user.marketingOptIn}
                  />
                  Send me new collection announcements and occasional offers.
                </label>
                <button className="button" disabled={busy}>
                  {busy ? "SAVING…" : "SAVE YOUR DETAILS"}
                </button>
              </form>
            </>
          ) : tab === "addresses" ? (
            <>
              <h2>Your favourite destinations.</h2>
              <p className="intro">
                Save an address for a little less typing next time.
              </p>
              <button className="button" onClick={() => setEditing(null)}>
                ADD A NEW ADDRESS
              </button>
              {addressError ? (
                <ErrorState message={addressError.message} />
              ) : (
                <div className="address-grid">
                  {addresses?.map((a) => (
                    <article className="address-card" key={a.id}>
                      <span className="eyebrow">
                        {a.label}
                        {a.isDefault ? " · DEFAULT" : ""}
                      </span>
                      <h3>{a.fullName}</h3>
                      <p>
                        {a.line1}
                        <br />
                        {a.line2 && (
                          <>
                            {a.line2}
                            <br />
                          </>
                        )}
                        {a.city}, {a.state} {a.pinCode}
                        <br />
                        {a.phone}
                      </p>
                      <div className="address-actions">
                        <button onClick={() => setEditing(a)}>
                          Edit address
                        </button>
                        <button onClick={() => removeAddress(a.id!)}>
                          Remove
                        </button>
                        {!a.isDefault && (
                          <button
                            onClick={async () => {
                              await patch(`/addresses/${a.id}`, {
                                isDefault: true,
                              });
                              await client.invalidateQueries({
                                queryKey: ["addresses"],
                              });
                            }}
                          >
                            Make default
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          ) : tab === "orders" ? (
            <>
              <h2>Your Saphire stories.</h2>
              <p className="intro">Every order, every little luxury.</p>
              {ordersError ? (
                <ErrorState message={ordersError.message} />
              ) : orders?.length ? (
                orders.map((o) => <OrderCard order={o} key={o.id} />)
              ) : (
                <Empty
                  title="The first chapter is yours."
                  description="Your order history will appear here after your first purchase."
                >
                  <Link className="button" href="/shop">
                    FIND SOMETHING SPECIAL
                  </Link>
                </Empty>
              )}
            </>
          ) : tab === "returns" ? (
            <>
              <h2>Here to make it right.</h2>
              <p className="intro">
                Open an order to request a return within 7 days of delivery.
              </p>
              {orders?.some((o) => o.returns.length) ? (
                orders
                  .filter((o) => o.returns.length)
                  .map((o) => <OrderCard order={o} key={o.id} />)
              ) : (
                <Empty
                  title="No return requests."
                  description="If something isn’t quite right, we’re here to help."
                >
                  <Link href="/account?tab=orders" className="button">
                    VIEW YOUR ORDERS
                  </Link>
                </Empty>
              )}
            </>
          ) : tab === "notifications" ? (
            <>
              <h2>A little update for you.</h2>
              {noticeError ? (
                <ErrorState message={noticeError.message} />
              ) : notifications?.length ? (
                notifications.map((n) => (
                  <article className="notification-card" key={n.id}>
                    <h3>{n.title}</h3>
                    <p>{n.body}</p>
                    <p>{new Date(n.createdAt).toLocaleDateString("en-IN")}</p>
                    {!n.read && (
                      <button
                        onClick={async () => {
                          await patch(`/notifications/${n.id}`, {});
                          await client.invalidateQueries({
                            queryKey: ["notifications"],
                          });
                        }}
                      >
                        Mark as read
                      </button>
                    )}
                  </article>
                ))
              ) : (
                <Empty
                  title="All caught up."
                  description="Order updates and personal notifications will appear here."
                />
              )}
            </>
          ) : (
            <>
              <h2>A little peace of mind.</h2>
              <p className="intro">
                Keep your account secure with a unique password.
              </p>
              <form className="form-stack" onSubmit={password}>
                <div className="form-field">
                  <label htmlFor="current-password">Current password</label>
                  <input
                    id="current-password"
                    name="currentPassword"
                    type="password"
                    required
                    autoComplete="current-password"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="new-password">New password</label>
                  <input
                    id="new-password"
                    name="password"
                    type="password"
                    required
                    minLength={10}
                    maxLength={72}
                    autoComplete="new-password"
                  />
                </div>
                <button className="button" disabled={busy}>
                  {busy ? "UPDATING…" : "UPDATE PASSWORD"}
                </button>
              </form>
              <div className="account-danger">
                <h2>Your privacy, your choice.</h2>
                <p>
                  Request account deletion. Our team will review your request
                  and any order records we need to retain.
                </p>
                <button
                  className="button button-outline"
                  onClick={() => setDeleting(true)}
                >
                  REQUEST ACCOUNT DELETION
                </button>
              </div>
            </>
          )}
        </section>
      </div>
      {editing !== undefined && (
        <Modal
          title={editing ? "Edit your address" : "A new destination"}
          onClose={closeAddress}
        >
          <AddressForm initial={editing || undefined} onSave={saveAddress} />
        </Modal>
      )}
      {deleting && (
        <Modal title="Request account deletion?" onClose={closeDelete}>
          <p style={{ fontSize: 13, marginBottom: 25 }}>
            This records a deletion request for the support team. You can
            contact support if you change your mind.
          </p>
          <button
            className="button"
            onClick={async () => {
              try {
                const result = await post("/auth/deletion-request", {});
                notify(result.message);
                setDeleting(false);
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            SUBMIT REQUEST
          </button>
        </Modal>
      )}
    </main>
  );
}
export function OrderCard({ order }: { order: Order }) {
  return (
    <article className="order-card">
      <div className="order-card-head">
        <div>
          <h3>{order.number}</h3>
          <p>
            {new Date(order.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}{" "}
            · {order.items.length} pieces
          </p>
        </div>
        <span className={`status-badge ${order.status.toLowerCase()}`}>
          {human(order.status)}
        </span>
      </div>
      {order.items.slice(0, 2).map((i) => (
        <div className="order-preview" key={i.id}>
          <img src={i.image} alt={i.name} />
          <div>
            <h4>{i.name}</h4>
            <p>
              {i.size} · Qty {i.quantity}
            </p>
          </div>
        </div>
      ))}
      <div className="order-card-foot">
        <strong>{money(order.total)}</strong>
        <Link className="text-link" href={`/orders/${order.id}`}>
          VIEW YOUR ORDER
        </Link>
      </div>
    </article>
  );
}
