"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { fmt } from "@/lib/data";
import { apiJson, API_BASE, RAZORPAY_KEY, getToken, normalizeMediaUrl } from "@/lib/api";
import { getImagesForColor } from "@/lib/productUtils";
import { trackInitiateCheckout, trackPurchase } from "@/lib/metaPixel";
import { trackAnalyticsEvent } from "@/lib/analyticsTracker";
import { isScrubSuitItem } from "@/lib/categoryUtils";

type CheckoutOrder = {
  orderNumber: string;
  totalAmount: number;
  razorpayOrderId?: string;
};

type SavedAddress = {
  id: number;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  type: string;
};

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayResponse) => void;
  prefill: { name: string; email?: string; contact: string };
  theme: { color: string };
  modal: { ondismiss: () => void };
};

type RazorpayInstance = {
  on: (event: "payment.failed", callback: () => void) => void;
  open: () => void;
};

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

export default function CheckoutPage() {
  const { cart, clearCart, toast, user, isHydrated, setIsAuthOpen, storeSettings, appliedPromo } = useApp();
  useEffect(() => {
    document.title = "Checkout | Medvarn";
    if (cart.length > 0) {
      const currentSub = cart.reduce((s, i) => s + i.price * i.qty, 0);
      try { trackInitiateCheckout(cart, currentSub); } catch {}
      try { trackAnalyticsEvent("CHECKOUT_STARTED", { subtotal: currentSub, itemsCount: cart.length }); } catch {}
    }
  }, []);
  const [submitting, setSubmitting] = useState(false);
  const [orderNum, setOrderNum] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const paramOrder = params.get("order") || params.get("id");
      if (paramOrder) {
        queueMicrotask(() => setOrderNum(paramOrder));
      }
    }
  }, []);
  const [shippingCost, setShippingCost] = useState<number>(0);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState("");
  const [shippingSuccess, setShippingSuccess] = useState("");
  const razorpayLoaded = useRef(false);
  const pendingOrderRef = useRef<CheckoutOrder | null>(null);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    phone: "",
    email: "",
    paymentMethod: "ONLINE" as "ONLINE" | "COD",
    promoCode: "",
  });
  const [promoInput, setPromoInput] = useState("");
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoMsg, setPromoMsg] = useState("");

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);

  useEffect(() => {
    if (user) {
      queueMicrotask(() => setForm((prev) => ({
        ...prev,
        firstName: user.firstName || prev.firstName,
        lastName: user.lastName || prev.lastName,
        phone: user.phone || prev.phone,
        email: user.email || prev.email,
      })));
      
      // Fetch saved addresses
      const fetchAddrs = async () => {
        const token = getToken();
        if (!token) return;
        try {
          const res = await apiJson<SavedAddress[]>("/users/me/addresses", { headers: { Authorization: `Bearer ${token}` } });
          if (res.success && Array.isArray(res.data)) {
            setSavedAddresses(res.data);
          }
        } catch {}
      };
      fetchAddrs();
    }
  }, [user]);

  const sub = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const totalQty = cart.reduce((a, b) => a + b.qty, 0);
  const volumeRate = totalQty >= 2 ? 0.05 : 0;
  const volumeDiscount = Math.round(sub * volumeRate);

  // Filter Scrub Suit items to restrict coupons strictly to Scrub Suits
  const scrubSuitItems = cart.filter((i) => isScrubSuitItem(i));
  // Use base product price (exclude embroidery addon) for coupon calculation
  const scrubSuitSubtotal = scrubSuitItems.reduce((s, i) => {
    const embPrice = (i.embroidery?.totalEmbroideryPrice || i.embroideryPrice || 0);
    return s + (i.price - embPrice) * i.qty;
  }, 0);
  const scrubSuitNetSubtotal = Math.max(0, scrubSuitSubtotal - Math.round(scrubSuitSubtotal * volumeRate));

  const activePromoDiscount = appliedPromo && scrubSuitNetSubtotal > 0
    ? Math.min(
        scrubSuitNetSubtotal,
        Math.round(
          appliedPromo.discountType === "PERCENTAGE" || (appliedPromo.discountValue && appliedPromo.discountValue <= 100 && (!appliedPromo.discountAmount || appliedPromo.discountAmount === 0))
            ? (scrubSuitNetSubtotal * (appliedPromo.discountValue || 10)) / 100
            : (appliedPromo.discountAmount || 0)
        )
      )
    : 0;

  const codSurcharge = form.paymentMethod === 'COD' 
    ? Math.round(sub * 0.10) 
    : 0;

  const tot = Math.max(0, sub - volumeDiscount + shippingCost - activePromoDiscount + codSurcharge);
  const hasCodDisabled = cart.some(i => i.codDisabled === true);

  // Shiprocket Serviceability Call
  useEffect(() => {
    if (form.pincode.length !== 6) {
      queueMicrotask(() => {
        setShippingError("");
        setShippingSuccess("");
      });
      return;
    }
    if (form.pincode.length === 6 && cart.length > 0) {
      queueMicrotask(() => {
        setShippingLoading(true);
        setShippingError("");
        setShippingSuccess("");
      });
      const totalWeight = cart.reduce((s, i) => {
        let w = 0.5;
        if (i.wt) {
          const num = parseFloat(i.wt);
          if (!isNaN(num)) {
            const lower = i.wt.toLowerCase();
            if (lower.includes('kg')) {
              w = num;
            } else if (lower.includes('g') || lower.includes('gm')) {
              w = num / 1000;
            } else {
              w = num < 10 ? num : num / 1000;
            }
          }
        }
        return s + Math.max(0.1, w) * i.qty;
      }, 0);
      const isCod = form.paymentMethod === "COD";
      
      // Auto-fill City & State using postal pincode API
      fetch(`https://api.postalpincode.in/pincode/${form.pincode}`)
        .then(r => r.json())
        .then(data => {
          if (data && data[0] && data[0].Status === "Success" && data[0].PostOffice?.length > 0) {
            const po = data[0].PostOffice[0];
            setForm(f => ({
              ...f,
              city: po.District || po.Block || f.city,
              state: po.State || f.state
            }));
          }
        })
        .catch(console.error);

      fetch(`${API_BASE}/orders/shipping-fee?subtotal=${sub}`)
        .then(r => r.json())
        .then(data => {
          if (data.success && data.data) {
            setShippingCost(Number(data.data));
            setShippingSuccess(Number(data.data) === 0 ? "✓ Free Promotional Shipping Applied!" : "✓ Delivery Available. Estimated in 5-7 days.");
          } else {
            setShippingCost(99);
          }
        })
        .catch(console.error)
        .finally(() => setShippingLoading(false));
    }
  }, [form.pincode, form.paymentMethod, cart]);

  const applyPromo = async () => {
    if (!promoInput.trim()) return;
    try {
      const res = await fetch(`${API_BASE}/promos/validate?code=${encodeURIComponent(promoInput)}&total=${sub}`);
      const data = await res.json();
      const discountAmt = Number(data.discountAmount) || 0;
      if (data.valid && discountAmt > 0) {
        setPromoDiscount(discountAmt);
        setForm((f) => ({ ...f, promoCode: promoInput.trim().toUpperCase() }));
        setPromoMsg(data.message || "Promo applied");
      } else if (data.valid && discountAmt === 0) {
        setPromoDiscount(0);
        setForm((f) => ({ ...f, promoCode: "" }));
        setPromoMsg("This promo code is valid but provides a ₹0 discount. Check minimum cart value.");
      } else {
        setPromoDiscount(0);
        setForm((f) => ({ ...f, promoCode: "" }));
        setPromoMsg(data.message || "Invalid promo");
      }
    } catch {
      setPromoMsg("Could not validate promo");
    }
  };

  useEffect(() => {
    if (typeof window === "undefined" || razorpayLoaded.current) return;
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      razorpayLoaded.current = true;
    };
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    if (hasCodDisabled && form.paymentMethod === "COD") {
      queueMicrotask(() => setForm(f => ({ ...f, paymentMethod: "ONLINE" })));
    }
  }, [hasCodDisabled, form.paymentMethod]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const verifyPayment = useCallback(
    async (orderData: CheckoutOrder, response: RazorpayResponse) => {
      try {
        const data = await apiJson<{ paymentStatus?: string }>("/orders/verify-payment", {
          method: "POST",
          body: JSON.stringify({
            orderNumber: orderData.orderNumber,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          }),
        });
        if (data.success && data.data?.paymentStatus === 'PAID') {
          setOrderNum(orderData.orderNumber);
          try {
            if (typeof window !== "undefined") {
              window.history.replaceState(null, "", `/checkout?status=success&order=${encodeURIComponent(orderData.orderNumber)}`);
            }
          } catch {}
          try { trackPurchase(orderData.orderNumber, orderData.totalAmount || tot, cart); } catch {}
          clearCart();
          toast("Payment Successful!", "ok");
        } else {
          toast("Payment verification failed", "bad");
        }
      } catch {
        toast("Payment verification failed", "bad");
      } finally {
        setSubmitting(false);
        pendingOrderRef.current = null;
      }
    },
    [clearCart, toast]
  );

  const handleOnlinePayment = useCallback(
    (orderData: CheckoutOrder) => {
      if (!orderData?.razorpayOrderId) {
        toast("Payment could not be started. Try again or use COD.", "bad");
        setSubmitting(false);
        return;
      }
      const activeRzpKey = storeSettings?.razorpay_key || RAZORPAY_KEY;
      if (!activeRzpKey) {
        toast("Razorpay is not configured on the storefront.", "bad");
        setSubmitting(false);
        return;
      }
      if (!window.Razorpay) {
        toast("Payment gateway is still loading. Please try again.", "bad");
        setSubmitting(false);
        return;
      }

      pendingOrderRef.current = orderData;

      const options = {
        key: activeRzpKey,
        amount: Math.round(orderData.totalAmount * 100),
        currency: "INR",
        name: "Medvarn",
        description: "Medical Wear Purchase",
        order_id: orderData.razorpayOrderId,
        handler: (response: RazorpayResponse) => verifyPayment(orderData, response),
        prefill: {
          name: `${form.firstName} ${form.lastName}`.trim(),
          email: user?.email,
          contact: form.phone,
        },
        theme: { color: "#203A5F" },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            pendingOrderRef.current = null;
            try {
              trackAnalyticsEvent("PAYMENT_CANCELLED", {
                orderNumber: orderData.orderNumber,
                amount: orderData.totalAmount,
                status: "CANCELLED_BY_USER"
              });
            } catch {}
            toast("Payment cancelled", "bad");
          },
        },
      };

      try {
        trackAnalyticsEvent("PAYMENT_POPUP_OPENED", {
          orderNumber: orderData.orderNumber,
          amount: orderData.totalAmount
        });
      } catch {}

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", () => {
        setSubmitting(false);
        pendingOrderRef.current = null;
        try {
          trackAnalyticsEvent("PAYMENT_FAILED", {
            orderNumber: orderData.orderNumber,
            amount: orderData.totalAmount
          });
        } catch {}
        toast("Payment failed. Please try again.", "bad");
      });
      rzp.open();
    },
    [form.firstName, form.lastName, form.phone, user?.email, toast, verifyPayment, storeSettings?.razorpay_key]
  );

  const placeOrder = async () => {
    if (submitting) return;
    if (
      !form.firstName?.trim() ||
      !form.lastName?.trim() ||
      !form.address?.trim() ||
      !form.city?.trim() ||
      !form.state?.trim() ||
      !form.pincode?.trim() ||
      !form.phone?.trim() ||
      !form.email?.trim()
    ) {
      return toast("Please fill in all shipping details, including email *", "bad");
    }

    const cleanPhone = (form.phone || "").replace(/\D/g, "");
    const isValid10 = cleanPhone.length === 10 && /^[6-9]\d{9}$/.test(cleanPhone);
    const isValid12 = cleanPhone.length === 12 && /^91[6-9]\d{9}$/.test(cleanPhone);
    const isValid11 = cleanPhone.length === 11 && cleanPhone.startsWith("0") && /^[6-9]\d{9}$/.test(cleanPhone.substring(1));

    if (!isValid10 && !isValid12 && !isValid11) {
      return toast("Please enter a valid 10-digit Indian mobile number (e.g. 9876543210)", "bad");
    }

    setSubmitting(true);
    const orderRequest = {
      ...form,
      promoCode: appliedPromo?.code || form.promoCode || undefined,
      shippingAmount: shippingCost,
      items: cart.map((i) => {
        const embObj = i.embroidery || i.embroideryCustomization;
        const embPrice = embObj?.totalEmbroideryPrice || i.embroideryPrice || undefined;
        const embDetails = embObj ? (typeof embObj === "string" ? embObj : JSON.stringify(embObj)) : (i.embroideryDetails || undefined);
        return {
          productId: i.id,
          variantId: i.variantId,
          size: i.size,
          colorHex: i.col,
          colorName: i.colNm,
          quantity: i.qty,
          embroideryPrice: embPrice,
          embroideryDetails: embDetails,
        };
      }),
    };
    try {
      const data = await apiJson<CheckoutOrder>("/orders", {
        method: "POST",
        body: JSON.stringify(orderRequest),
      });
      if (data.success && data.data) {
        if (form.paymentMethod === "ONLINE") {
          handleOnlinePayment(data.data);
        } else {
          setOrderNum(data.data.orderNumber);
          try {
            if (typeof window !== "undefined") {
              window.history.replaceState(null, "", `/checkout?status=success&order=${encodeURIComponent(data.data.orderNumber)}`);
            }
          } catch {}
          try { trackPurchase(data.data.orderNumber, data.data.totalAmount || tot, cart); } catch {}
          clearCart();
          setSubmitting(false);
        }
      } else {
        toast(data.message || "Could not place order", "bad");
        setSubmitting(false);
      }
    } catch {
      toast("Error placing order. Please try again.", "bad");
      setSubmitting(false);
    }
  };

  if (!isHydrated) return <div className="min-h-screen flex items-center justify-center">Loading Experience...</div>;

  if (orderNum) {
    return (
      <div className="co-container page">
        <div className="co-success-card">
          <div className="co-success-icon">🎉</div>
          <h2 className="co-success-h">Order Confirmed!</h2>
          <p className="co-success-p">
            Thank you for choosing Medvarn. Your order <strong>{orderNum}</strong> has been placed and is being prepared for shipment.
          </p>
          <div className="co-success-btns">
            <Link href="/" className="pdp-buy-btn flex items-center justify-center" style={{ height: '60px' }}>Continue Shopping</Link>
            <Link href={`/track?order=${encodeURIComponent(orderNum)}`} className="pdp-heart-btn" style={{ height: '60px' }}>Track Order</Link>
          </div>

          <div style={{ marginTop: '30px', padding: '20px', background: '#f8fafc', borderRadius: '16px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
              Love Medvarn Medical Wear?
            </div>
            <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '14px' }}>
              Share your feedback on Google to help fellow healthcare professionals discover premium medical wear.
            </p>
            <a
              href="https://g.page/r/CXy4nS7KTjN4EBM/review"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 20px',
                borderRadius: '10px',
                background: '#ffffff',
                border: '1.5px solid #cbd5e1',
                color: '#1e293b',
                fontWeight: 700,
                fontSize: '13px',
                textDecoration: 'none',
                boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
              }}
            >
              ⭐⭐⭐⭐⭐ Leave a 5-Star Google Review
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="co-container page text-center">
        <div className="co-success-icon">🛒</div>
        <h2 className="co-success-h">Your bag is empty</h2>
        <p className="co-success-p">Add some of our premium medical essentials before checking out.</p>
        <Link href="/products" className="pdp-buy-btn inline-flex items-center justify-center" style={{ maxWidth: '300px', height: '60px' }}>Shop Collection</Link>
      </div>
    );
  }

  if (!isHydrated) {
    return <div className="co-container page" style={{ minHeight: '70vh' }} />;
  }

  return (
    <div className="co-container page">
      <h1 className="co-title">Secure Checkout</h1>

      <div className="co-grid-premium">
        <div className="co-card-premium">
          {/* Contact Details at Top */}
          <div className="co-form-group" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '20px', marginBottom: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--ink)', margin: 0 }}>Contact</h3>
              {!user && (
                <div style={{ fontSize: '13px', color: '#64748b' }}>
                  Already have an account?{' '}
                  <button onClick={() => setIsAuthOpen(true)} style={{ color: 'var(--accent-blue)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline', fontWeight: 600 }}>
                    Log in
                  </button>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
              <input 
                name="email" 
                type="email" 
                className="co-input-field" 
                placeholder="Email for order confirmation" 
                value={form.email} 
                onChange={handleInputChange} 
              />
            </div>
            {!user && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input type="checkbox" id="email-marketing" defaultChecked style={{ cursor: 'pointer' }} />
                <label htmlFor="email-marketing" style={{ fontSize: '13px', color: '#475569', cursor: 'pointer', userSelect: 'none' }}>Email me with news and offers</label>
              </div>
            )}
          </div>

          {/* STEP 1: SHIPPING */}
          <div className="co-form-group">
            <h3 className="co-section-title"><span className="step-n">1</span> Delivery Details</h3>
            {!user && (
              <div className="co-signin-banner">
                <div className="co-signin-text">
                  <span style={{ fontSize: '20px' }}>⚡</span>
                  <div>
                    <strong>Faster checkout</strong>
                    <p>Sign in to auto-fill your saved address</p>
                  </div>
                </div>
                <button onClick={() => setIsAuthOpen(true)} className="co-signin-btn">Sign In</button>
              </div>
            )}
            
            {user && savedAddresses.length > 0 && (
              <div style={{ marginBottom: "20px", padding: "20px", background: "#f8fafc", borderRadius: "12px", border: "1px solid #e2e8f0" }}>
                <h4 style={{ fontSize: "14px", fontWeight: 700, marginBottom: "12px", color: "#0f172a" }}>Select a Saved Address</h4>
                <div style={{ display: "flex", gap: "12px", overflowX: "auto", paddingBottom: "5px" }}>
                  {savedAddresses.map(a => (
                    <div 
                      key={a.id} 
                      onClick={() => setForm(f => ({
                        ...f, address: a.addressLine1 + (a.addressLine2 ? ', ' + a.addressLine2 : ''), city: a.city, state: a.state, pincode: a.pincode, phone: a.phone
                      }))}
                      style={{ border: "1px solid #cbd5e1", background: "white", padding: "12px", borderRadius: "8px", cursor: "pointer", minWidth: "200px" }}
                    >
                      <div style={{ fontWeight: 700, fontSize: "13px", marginBottom: "4px" }}>{a.type}</div>
                      <div style={{ fontSize: "12px", color: "#64748b" }}>{a.addressLine1}, {a.city} {a.pincode}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="co-input-row">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
                  First Name <span style={{ color: '#e11d48' }}>*</span>
                </label>
                <input name="firstName" className="co-input-field" placeholder="First Name" value={form.firstName} onChange={handleInputChange} style={{ height: "48px", borderRadius: "12px" }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
                  Last Name <span style={{ color: '#e11d48' }}>*</span>
                </label>
                <input name="lastName" className="co-input-field" placeholder="Last Name" value={form.lastName} onChange={handleInputChange} style={{ height: "48px", borderRadius: "12px" }} />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '20px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
                Full Address / Street / Floor <span style={{ color: '#e11d48' }}>*</span>
              </label>
              <input name="address" className="co-input-field" placeholder="Full Address / Street / Floor" value={form.address} onChange={handleInputChange} style={{ height: "48px", borderRadius: "12px" }} />
            </div>
            <div className="co-input-row-3">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
                  City <span style={{ color: '#e11d48' }}>*</span>
                </label>
                <input name="city" className="co-input-field" placeholder="City" value={form.city} onChange={handleInputChange} style={{ height: "48px", borderRadius: "12px" }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
                  State <span style={{ color: '#e11d48' }}>*</span>
                </label>
                <input name="state" className="co-input-field" placeholder="State" value={form.state} onChange={handleInputChange} style={{ height: "48px", borderRadius: "12px" }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
                  Pincode <span style={{ color: '#e11d48' }}>*</span>
                </label>
                <input name="pincode" className="co-input-field" placeholder="Pincode" maxLength={6} value={form.pincode} onChange={e => setForm({...form, pincode: e.target.value.replace(/[^0-9]/g, '')})} style={{ height: "48px", borderRadius: "12px" }} />
              </div>
            </div>
            {shippingError && <p style={{ color: '#e11d48', fontSize: '13px', fontWeight: 600, marginBottom: '20px' }}>{shippingError}</p>}
            {shippingSuccess && <p style={{ color: 'var(--success)', fontSize: '13px', fontWeight: 600, marginBottom: '20px' }}>{shippingSuccess}</p>}
            {shippingLoading && <p style={{ color: 'var(--accent-blue)', fontSize: '13px', fontWeight: 600, marginBottom: '20px' }}>Calculating live shipping rates...</p>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '20px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
                Mobile Number <span style={{ color: '#e11d48' }}>*</span>
              </label>
              <input
                name="phone"
                type="tel"
                className="co-input-field"
                placeholder="10-digit Mobile Number (e.g. 9876543210)"
                maxLength={12}
                value={form.phone}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9]/g, "");
                  setForm({ ...form, phone: cleaned });
                }}
              />
            </div>
          </div>

          {/* STEP 2: PAYMENT */}
          <div className="co-form-group">
            <h3 className="co-section-title"><span className="step-n">2</span> Payment Selection</h3>
            <div onClick={() => setForm(f => ({ ...f, paymentMethod: 'ONLINE' }))} className={`co-pay-method ${form.paymentMethod === 'ONLINE' ? 'active' : ''}`}>
              <div className="co-radio-circle" />
              <div className="co-pay-info">
                <span className="co-pay-name">Instant Online Payment</span>
                <span className="co-pay-desc">UPI, Cards, Netbanking — Secured by Razorpay</span>
              </div>
              <span className="text-2xl">💳</span>
            </div>
            {hasCodDisabled ? (
              <div 
                style={{ 
                  opacity: 0.6, 
                  cursor: "not-allowed", 
                  background: "#f8fafc", 
                  border: "1px dashed #cbd5e1" 
                }} 
                className="co-pay-method"
              >
                <div className="co-radio-circle" style={{ background: "#cbd5e1", border: "1px solid #cbd5e1" }} />
                <div className="co-pay-info">
                  <span className="co-pay-name" style={{ color: "#64748b" }}>Cash on Delivery (Unavailable)</span>
                  <span className="co-pay-desc" style={{ color: "#ef4444", fontWeight: 600 }}>
                    COD is disabled for one or more items in your cart.
                  </span>
                </div>
                <span className="text-2xl">🚚</span>
              </div>
            ) : (
              <div onClick={() => setForm(f => ({ ...f, paymentMethod: 'COD' }))} className={`co-pay-method ${form.paymentMethod === 'COD' ? 'active' : ''}`}>
                <div className="co-radio-circle" />
                <div className="co-pay-info">
                  <span className="co-pay-name">Cash on Delivery</span>
                  <span className="co-pay-desc">Pay upon delivery at your doorstep (+10% COD handling fee applies)</span>
                </div>
                <span className="text-2xl">🚚</span>
              </div>
            )}
          </div>

          <button onClick={placeOrder} disabled={submitting} className="pdp-buy-btn mt-4">
            {submitting ? 'Processing...' : `Complete Purchase — ${fmt(tot)}`}
          </button>

          {/* TRUST STRIP */}
          <div className="co-checkout-trust">
            <div className="co-trust-badge">🔒 SSL Encrypted</div>
            <div className="co-trust-badge">🛡️ Razorpay Secured</div>
            <div className="co-trust-badge">↩️ Easy Returns</div>
            <div className="co-trust-badge">
              📦 {(() => {
                let txt = `Free Shipping ₹${storeSettings?.SHIPPING_FREE_THRESHOLD || 999}+`;
                if (storeSettings?.SHIPPING_PROMO_FREE_UNTIL) {
                  const promoDate = new Date(storeSettings.SHIPPING_PROMO_FREE_UNTIL);
                  if (new Date() < promoDate) {
                    txt = `Free Shipping till ${promoDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
                  }
                }
                return txt;
              })()}
            </div>
          </div>
        </div>

        {/* SUMMARY */}
        <aside className="co-sticky-sidebar">
          <h2 className="co-summary-hd">Order Overview</h2>
          <div className="co-item-list">
            {cart.map(i => {
              const colorIdx = i.clrs?.indexOf(i.col) ?? 0;
              const images = getImagesForColor(i, colorIdx !== -1 ? colorIdx : 0);
              const thumb = normalizeMediaUrl(images[0] || i.imgs?.[0]);
              const isEligibleForCoupon = isScrubSuitItem(i);
              return (
                <div key={i.k} className="co-item-box">
                  <div className="co-item-thumb">
                    {thumb ? <img src={thumb} alt="" /> : <span className="text-2xl">{i.emo}</span>}
                  </div>
                  <div className="co-item-details">
                    <span className="co-item-name">{i.short || i.name}</span>
                    <span className="co-item-variant">{i.qty} × {i.size} / {i.colNm}</span>
                    {appliedPromo && isEligibleForCoupon && (
                      <span style={{ fontSize: "10px", color: "#166534", background: "#dcfce7", padding: "1px 6px", borderRadius: "10px", fontWeight: 700, marginTop: "2px", display: "inline-block" }}>
                        🏷️ {appliedPromo.code} Applied
                      </span>
                    )}
                    {appliedPromo && !isEligibleForCoupon && (
                      <span style={{ fontSize: "9.5px", color: "#64748b", background: "#f1f5f9", padding: "1px 5px", borderRadius: "10px", marginTop: "2px", display: "inline-block" }}>
                        Coupon N/A
                      </span>
                    )}
                  </div>
                  <span className="co-item-price">{fmt(i.price * i.qty)}</span>
                </div>
              );
            })}
          </div>

          <div className="co-totals-wrap">
            <div className="co-total-row">
              <span>Subtotal</span>
              <span className="co-val-ink">{fmt(sub)}</span>
            </div>
            {volumeDiscount > 0 && (
              <div className="co-total-row">
                <span>Multi-Item Savings ({totalQty === 2 ? '5%' : '10%'})</span>
                <span style={{ color: '#16a34a', fontWeight: 700 }}>-{fmt(volumeDiscount)}</span>
              </div>
            )}
            <div className="co-total-row">
              <span>Shipping Cost {shippingLoading ? '(Calculating...)' : ''}</span>
              <span className={shippingCost === 0 ? 'co-val-free' : 'co-val-ink'}>{shippingCost === 0 ? 'COMPLIMENTARY' : fmt(shippingCost)}</span>
            </div>
            {activePromoDiscount > 0 && (
              <div className="co-total-row">
                <span>Coupon Discount ({appliedPromo?.code || 'PROMO'})</span>
                <span style={{ color: '#16a34a', fontWeight: 700 }}>-{fmt(activePromoDiscount)}</span>
              </div>
            )}
            {codSurcharge > 0 && (
              <div className="co-total-row">
                <span>COD Handling Fee (+10%)</span>
                <span style={{ color: '#d97706', fontWeight: 700 }}>+{fmt(codSurcharge)}</span>
              </div>
            )}
            <div className="co-total-row grand" style={{ marginBottom: '2px' }}>
              <span>Grand Total</span>
              <span>{fmt(tot)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b', fontWeight: 600, paddingBottom: '12px', marginBottom: '8px' }}>
              <span>Inclusive of 5% GST</span>
              <span>{fmt((sub - activePromoDiscount) * 0.05 / 1.05)}</span>
            </div>
          </div>

          {/* SIDEBAR TRUST INFO */}
          <div className="co-sidebar-trust">
            {[['🚚', 'Live Courier Rates', `Shipping is calculated directly via Shiprocket.`],
            ['↩️', 'Easy Returns', '7-day hassle-free returns on all orders.'],
            ['💬', 'Support', 'Need help? Chat with us or call Mon–Sat 10am–6pm.']
            ].map(([ico, title, desc]) => (
              <div key={title} className="co-sidebar-policy">
                <span className="co-sidebar-policy-icon">{ico}</span>
                <div>
                  <strong>{title}</strong>
                  <p>{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
