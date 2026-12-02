"use client";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, Truck, Gift } from "lucide-react";
import { api, post, money } from "@/lib/api";
import type { Cart, User, Address, Totals, Content, Order } from "@/lib/types";
import { useUI } from "@/lib/store";
import { AddressForm, blankAddress } from "./address-form";
import { Loading, ErrorState, Empty } from "./ui";
export function Checkout() {
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState<Address | null>(null);
  const [billing, setBilling] = useState<Address | null>(null);
  const [sameBilling, setSameBilling] = useState(true);
  const [editingBilling, setEditingBilling] = useState(false);
  const [savedId, setSavedId] = useState("");
  const [method, setMethod] = useState("cod");
  const [gift, setGift] = useState(false);
  const [message, setMessage] = useState("");
  const [terms, setTerms] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState("");
  const [totals, setTotals] = useState<Totals | null>(null);
  const [error, setError] = useState("");
  const [couponError, setCouponError] = useState("");
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState("");
  const router = useRouter();
  const client = useQueryClient();
  const { notify } = useUI();
  const {
    data: cart,
    isLoading,
    error: cartError,
    refetch,
  } = useQuery({ queryKey: ["cart"], queryFn: () => api<Cart>("/cart") });
  const { data: user } = useQuery({
    queryKey: ["me"],
    queryFn: () => api<User | null>("/auth/me"),
  });
  const { data: addresses } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => api<Address[]>("/addresses"),
    enabled: !!user,
  });
  const { data: content } = useQuery({
    queryKey: ["content"],
    queryFn: () => api<Content>("/content"),
  });
  useEffect(() => {
    if (user && !email) setEmail(user.email);
  }, [user, email]);
  useEffect(() => {
    const stored =
      sessionStorage.getItem("saphire.checkout-key") || crypto.randomUUID();
    sessionStorage.setItem("saphire.checkout-key", stored);
    setKey(stored);
  }, []);
  useEffect(() => {
    if (!cart?.items.length) return;
    let active = true;
    post<Totals>("/cart/quote", {
      email: email || undefined,
      gift,
      coupon: coupon || undefined,
    })
      .then((t) => {
        if (active) {
          setTotals(t);
          setCouponError("");
        }
      })
      .catch((e) => {
        if (active) {
          setCouponError(e.message);
          setTotals(null);
        }
      });
    return () => {
      active = false;
    };
  }, [cart, email, gift, coupon]);
  async function applyCoupon() {
    setCouponError("");
    try {
      const t = await post<Totals>("/cart/quote", {
        email: email || undefined,
        gift,
        coupon: couponInput || undefined,
      });
      setCoupon(couponInput.toUpperCase());
      setTotals(t);
      notify(couponInput ? "Your offer has been applied." : "Offer removed.");
    } catch (e) {
      setCouponError((e as Error).message);
    }
  }
  async function saveShipping(value: Address) {
    const result = await api<{ serviceable: boolean; message: string }>(
      `/serviceability/${value.pinCode}`,
    );
    if (!result.serviceable) throw new Error(result.message);
    setAddress(value);
    if (sameBilling) {
      setBilling(value);
      setStep(2);
    } else setEditingBilling(true);
  }
  async function place() {
    setBusy(true);
    setError("");
    try {
      if (!address || !billing || !terms)
        throw new Error("Please complete your details and accept the terms.");
      const order = await post<Order>("/orders", {
        email,
        address,
        billingAddress: billing,
        method,
        gift,
        giftMessage: gift ? message : undefined,
        coupon: coupon || undefined,
        terms,
        idempotencyKey: key,
      });
      sessionStorage.removeItem("saphire.checkout-key");
      await Promise.all([
        client.invalidateQueries({ queryKey: ["cart"] }),
        client.invalidateQueries({ queryKey: ["orders"] }),
        client.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
      router.push(`/order-confirmation?id=${order.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (isLoading)
    return (
      <main id="main">
        <Loading />
      </main>
    );
  if (cartError)
    return (
      <main id="main">
        <ErrorState message={cartError.message} retry={refetch} />
      </main>
    );
  if (!cart?.items.length)
    return (
      <main id="main">
        <Empty
          title="A little luxury starts with a piece you love."
          description="Your bag is empty. Find your favourite before checking out."
        >
          <Link className="button" href="/shop">
            EXPLORE JEWELLERY
          </Link>
        </Empty>
      </main>
    );
  const summary = totals || cart.totals;
  const shipping = content?.settings.shipping;
  return (
    <main id="main">
      <div className="page-heading">
        <span className="eyebrow">A LITTLE CLOSER TO YOURS</span>
        <h1>The final, thoughtful details.</h1>
        <p>Make yourself at home. We’ll take care of the rest.</p>
      </div>
      <div className="checkout-page">
        <div className="checkout-grid">
          <div>
            <div className="checkout-steps">
              {["Your details", "Address", "Delivery", "Payment", "Review"].map(
                (label, i) => (
                  <span key={label} className={step >= i ? "active" : ""}>
                    {i + 1}. {label}
                  </span>
                ),
              )}
            </div>
            {error && (
              <p
                className="form-error"
                role="alert"
                style={{ marginBottom: 20 }}
              >
                {error}
              </p>
            )}
            <section className="checkout-step">
              {step === 0 ? (
                <>
                  <h2>Let’s start with you.</h2>
                  <p className="intro">
                    {user ? (
                      `Welcome, ${user.name}.`
                    ) : (
                      <>
                        <Link
                          href="/login?next=/checkout"
                          className="text-link"
                        >
                          SIGN IN
                        </Link>{" "}
                        or continue as our guest.
                      </>
                    )}
                  </p>
                  <form
                    className="form-stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      setStep(1);
                    }}
                  >
                    <div className="form-field">
                      <label htmlFor="checkout-email">
                        Email address for order updates
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        maxLength={254}
                      />
                    </div>
                    <p className="tax-note">
                      We’ll only use this for order updates. Promotional emails
                      require a separate opt-in.
                    </p>
                    <button className="button">CONTINUE TO ADDRESS</button>
                  </form>
                </>
              ) : step === 1 ? (
                <>
                  <h2>
                    {editingBilling
                      ? "Your billing address."
                      : "Where shall we send it?"}
                  </h2>
                  <p className="intro">We currently deliver within India.</p>
                  {editingBilling ? (
                    <AddressForm
                      initial={billing || blankAddress}
                      button="SAVE BILLING ADDRESS"
                      onSave={async (value) => {
                        setBilling(value);
                        setEditingBilling(false);
                        setStep(2);
                      }}
                    />
                  ) : (
                    <>
                      {!!addresses?.length && (
                        <>
                          <div className="form-field">
                            <label htmlFor="saved-address">
                              Choose a saved address
                            </label>
                            <select
                              id="saved-address"
                              value={savedId}
                              onChange={(e) => setSavedId(e.target.value)}
                            >
                              <option value="">Enter a new address</option>
                              {addresses.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.label} · {a.line1}, {a.city}
                                </option>
                              ))}
                            </select>
                          </div>
                          {savedId && (
                            <button
                              className="button"
                              style={{ marginTop: 20 }}
                              onClick={async () => {
                                setError("");
                                try {
                                  await saveShipping(
                                    addresses.find((a) => a.id === savedId)!,
                                  );
                                } catch (e) {
                                  setError((e as Error).message);
                                }
                              }}
                            >
                              USE THIS ADDRESS
                            </button>
                          )}
                        </>
                      )}
                      <label
                        className="check-label"
                        style={{ margin: "25px 0" }}
                      >
                        <input
                          type="checkbox"
                          checked={sameBilling}
                          onChange={(e) => setSameBilling(e.target.checked)}
                        />
                        My billing and shipping addresses are the same.
                      </label>
                      {!savedId && (
                        <AddressForm
                          initial={
                            address || {
                              ...blankAddress,
                              fullName: user?.name || "",
                              phone: user?.phone || "",
                            }
                          }
                          onSave={saveShipping}
                          button={
                            sameBilling
                              ? "CONTINUE TO DELIVERY"
                              : "CONTINUE TO BILLING"
                          }
                        />
                      )}
                    </>
                  )}
                  <button
                    className="text-link"
                    style={{ marginTop: 25 }}
                    onClick={() => {
                      if (editingBilling) setEditingBilling(false);
                      else setStep(0);
                    }}
                  >
                    BACK
                  </button>
                </>
              ) : step === 2 ? (
                <>
                  <h2>Worth the little wait.</h2>
                  <p className="intro">
                    Thoughtfully packed, on its way to you.
                  </p>
                  <div className="checkout-option selected">
                    <Truck size={24} strokeWidth={1.2} />
                    <div>
                      <h3>
                        Standard delivery ·{" "}
                        {summary.shipping
                          ? money(summary.shipping)
                          : "Complimentary"}
                      </h3>
                      <p>
                        Estimated 5–7 business days. Tracking details are shared
                        after dispatch.
                      </p>
                    </div>
                  </div>
                  <label
                    className={`checkout-option ${gift ? "selected" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={gift}
                      onChange={(e) => setGift(e.target.checked)}
                    />
                    <Gift size={23} strokeWidth={1.2} />
                    <div>
                      <h3>
                        Make it a gift ·{" "}
                        {money(shipping?.giftPackaging || 19900)}
                      </h3>
                      <p>
                        Signature gift packaging and a personal message, just
                        for them.
                      </p>
                    </div>
                  </label>
                  {gift && (
                    <div className="form-field">
                      <label htmlFor="gift-message">
                        Your gift message · optional
                      </label>
                      <textarea
                        id="gift-message"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        maxLength={300}
                        placeholder="A little note from the heart…"
                      />
                    </div>
                  )}
                  <div className="checkout-buttons">
                    <button
                      className="button button-outline"
                      onClick={() => setStep(1)}
                    >
                      BACK
                    </button>
                    <button className="button" onClick={() => setStep(3)}>
                      CONTINUE TO PAYMENT
                    </button>
                  </div>
                </>
              ) : step === 3 ? (
                <>
                  <h2>A thoughtful choice.</h2>
                  <p className="intro">
                    Choose the payment method that works for you.
                  </p>
                  {shipping?.codEnabled !== false && (
                    <label
                      className={`checkout-option ${method === "cod" ? "selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        checked={method === "cod"}
                        onChange={() => setMethod("cod")}
                      />
                      <div>
                        <h3>Cash on delivery</h3>
                        <p>
                          Your order is confirmed now. Payment is due when your
                          order arrives.
                        </p>
                      </div>
                    </label>
                  )}
                  {content?.developmentPayments && (
                    <label
                      className={`checkout-option ${method === "development" ? "selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        checked={method === "development"}
                        onChange={() => setMethod("development")}
                      />
                      <div>
                        <h3>Development-only simulated payment</h3>
                        <p>
                          Testing only. No money is collected and no payment
                          credentials are required.
                        </p>
                      </div>
                    </label>
                  )}
                  {content?.developmentPayments && (
                    <p className="development-notice">
                      This is a development store. Simulated payments do not
                      process money. Live card and UPI payments will be enabled
                      after Razorpay integration.
                    </p>
                  )}
                  <div className="checkout-buttons">
                    <button
                      className="button button-outline"
                      onClick={() => setStep(2)}
                    >
                      BACK
                    </button>
                    <button
                      className="button"
                      onClick={() => setStep(4)}
                      disabled={
                        method === "cod" && shipping?.codEnabled === false
                      }
                    >
                      REVIEW YOUR ORDER
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h2>Something lovely, almost yours.</h2>
                  <p className="intro">One last look at the little details.</p>
                  <div className="checkout-review-block">
                    <h3>Your details</h3>
                    <p>{email}</p>
                    <button onClick={() => setStep(0)}>Edit details</button>
                  </div>
                  <div className="checkout-review-block">
                    <h3>Deliver to</h3>
                    <p>
                      {address?.fullName}
                      <br />
                      {address?.line1}
                      <br />
                      {address?.line2}
                      <br />
                      {address?.city}, {address?.state} {address?.pinCode}
                      <br />
                      {address?.phone}
                    </p>
                    <button onClick={() => setStep(1)}>Edit address</button>
                  </div>
                  {!sameBilling && (
                    <div className="checkout-review-block">
                      <h3>Billing address</h3>
                      <p>
                        {billing?.fullName}
                        <br />
                        {billing?.line1}
                        <br />
                        {billing?.city}, {billing?.state} {billing?.pinCode}
                      </p>
                    </div>
                  )}
                  <div className="checkout-review-block">
                    <h3>Delivery & payment</h3>
                    <p>
                      Standard delivery · 5–7 business days
                      <br />
                      {method === "development"
                        ? "Development-only simulated payment"
                        : "Cash on delivery"}
                      {gift && (
                        <>
                          <br />
                          Signature gift packaging
                          {message && <> · “{message}”</>}
                        </>
                      )}
                    </p>
                    <button onClick={() => setStep(3)}>Change payment</button>
                  </div>
                  <label className="check-label" style={{ marginTop: 25 }}>
                    <input
                      type="checkbox"
                      checked={terms}
                      onChange={(e) => setTerms(e.target.checked)}
                    />
                    <span>
                      I agree to the{" "}
                      <Link
                        href="/terms-and-conditions"
                        target="_blank"
                        style={{ textDecoration: "underline" }}
                      >
                        terms & conditions
                      </Link>{" "}
                      and{" "}
                      <Link
                        href="/return-policy"
                        target="_blank"
                        style={{ textDecoration: "underline" }}
                      >
                        return policy
                      </Link>
                      .
                    </span>
                  </label>
                  <div className="checkout-buttons">
                    <button
                      className="button button-outline"
                      onClick={() => setStep(3)}
                      disabled={busy}
                    >
                      BACK
                    </button>
                    <button
                      className="button"
                      onClick={place}
                      disabled={busy || !terms || !!couponError}
                    >
                      {busy
                        ? "PLACING YOUR ORDER…"
                        : `PLACE ORDER · ${money(summary.total)}`}
                    </button>
                  </div>
                </>
              )}
            </section>
          </div>
          <aside className="order-summary">
            <h2>Your beautiful choices.</h2>
            {cart.items.map((i) => (
              <div className="summary-item" key={i.id}>
                <img
                  src={i.variant.product.images[0]?.url}
                  alt={i.variant.product.name}
                />
                <div>
                  <h3>{i.variant.product.name}</h3>
                  <p>
                    {i.variant.size} · Qty {i.quantity}
                  </p>
                  <strong>
                    {money(
                      (i.variant.price ?? i.variant.product.price) * i.quantity,
                    )}
                  </strong>
                </div>
              </div>
            ))}
            <div className="coupon-field">
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                aria-label="Offer code"
                placeholder="Have an offer code?"
                maxLength={50}
              />
              <button onClick={applyCoupon}>APPLY</button>
            </div>
            {couponError && (
              <p className="form-error" role="alert">
                {couponError}
              </p>
            )}
            {coupon && (
              <button
                className="text-link"
                style={{ fontSize: 9 }}
                onClick={() => {
                  setCoupon("");
                  setCouponInput("");
                  setCouponError("");
                }}
              >
                REMOVE {coupon}
              </button>
            )}
            <div className="summary-line">
              <span>Subtotal</span>
              <span>{money(summary.subtotal)}</span>
            </div>
            {!!summary.discount && (
              <div className="summary-line">
                <span>Your little saving</span>
                <span>−{money(summary.discount)}</span>
              </div>
            )}
            <div className="summary-line">
              <span>Shipping</span>
              <span>
                {summary.shipping ? money(summary.shipping) : "Complimentary"}
              </span>
            </div>
            {gift && (
              <div className="summary-line">
                <span>Gift packaging</span>
                <span>{money(summary.giftPackaging)}</span>
              </div>
            )}
            <div className="summary-line total">
              <span>Total</span>
              <strong>{money(summary.total)}</strong>
            </div>
            <p className="tax-note">
              Includes applicable tax of {money(summary.tax)}.
            </p>
            <span className="secure-note" style={{ marginTop: 25 }}>
              <ShieldCheck size={15} />
              Your order. Thoughtfully handled.
            </span>
          </aside>
        </div>
      </div>
    </main>
  );
}
