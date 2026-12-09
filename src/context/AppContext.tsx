"use client";

import React, { createContext, useContext, useReducer, useState, useCallback, useEffect } from "react";
import { ApiProduct, Product, cn } from "@/lib/data";
import {
  API_BASE,
  TOKEN_KEY,
  UNAUTHORIZED_EVENT,
  apiJson,
  clearToken,
  getToken,
} from "@/lib/api";
import { mapApiProduct, toApiProductRequest, resolveVariantId } from "@/lib/productUtils";
import { HARDCODED_CATEGORIES } from "@/lib/navData";
import { trackAddToCart } from "@/lib/metaPixel";

interface EmbroideryCartCustomization {
  selectedOption: string;
  line1?: string;
  line2?: string;
  fontStyle?: string;
  textColor?: string;
  totalEmbroideryPrice?: number;
}
export interface EmbroideryCustomizationInput {
  line1?: string;
  line2?: string;
  selectedOption?: string;
  totalEmbroideryPrice?: number;
  fontStyle?: string;
  textColor?: string;
  selectedIconId?: string;
  customLogoUrl?: string | null;
  customLogoFileName?: string | null;
  customLogoSize?: number | null;
  textPositionPlacement?: string;
  iconPositionPlacement?: string;
}

interface WishlistEntry {
  variantId?: string;
  productId: number | string;
}

interface CartApiItem {
  id?: number;
  productId: number;
  productName: string;
  price: number;
  imageUrl?: string;
  colorName?: string;
  colorHex?: string;
  size?: string;
  quantity: number;
  variantId?: number;
  embroideryDetails?: string;
  embroideryPrice?: number;
}

interface CartApiResponse {
  items: CartApiItem[];
}

function isEmbroideryCustomization(value: unknown): value is EmbroideryCartCustomization {
  if (typeof value !== "object" || value === null) return false;
  if (!("selectedOption" in value) || !("line1" in value) || !("line2" in value)) return false;
  return typeof value.selectedOption === "string";
}

function parseEmbroideryCustomization(value: string): EmbroideryCartCustomization | undefined {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!isEmbroideryCustomization(parsed)) return undefined;
    return {
      selectedOption: parsed.selectedOption,
      line1: typeof parsed.line1 === "string" ? parsed.line1 : undefined,
      line2: typeof parsed.line2 === "string" ? parsed.line2 : undefined,
      fontStyle: typeof parsed.fontStyle === "string" ? parsed.fontStyle : undefined,
      textColor: typeof parsed.textColor === "string" ? parsed.textColor : undefined,
      totalEmbroideryPrice: typeof parsed.totalEmbroideryPrice === "number" ? parsed.totalEmbroideryPrice : undefined,
    };
  } catch {
    return undefined;
  }
}

export interface Banner {
  id: number;
  isActive: boolean;
  position: string;
  imageUrl: string;
  linkUrl?: string;
  title?: string;
}

export interface Collection {
  id: number;
  name: string;
  [key: string]: unknown;
}

export interface BulkOrderTier {
  minQuantity: number;
  discountPercent: number;
  [key: string]: unknown;
}

interface CartItem extends Product {
  k: string;
  col: string;
  colNm: string;
  size: string;
  qty: number;
  variantId?: number;
  embroidery?: EmbroideryCustomizationInput;
  embroideryCustomization?: EmbroideryCustomizationInput;
  embroideryPrice?: number;
  embroideryDetails?: string;
}

interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: string;
}

interface LoginOptions {
  adminOnly?: boolean;
}

export interface StoreSettings {
  SHIPPING_BASE_FEE: string;
  SHIPPING_FREE_THRESHOLD: string;
  SHIPPING_PROMO_FREE_UNTIL: string;
  razorpay_key?: string;
}

export interface AppliedPromo {
  code: string;
  discountAmount: number;
  discountValue?: number;
  discountType?: string;
  message?: string;
}

interface AppContextType {
  cart: CartItem[];
  wishlist: string[];
  products: Product[];
  categories: Record<string, unknown>[];
  categoryTree: typeof HARDCODED_CATEGORIES;
  navItems: unknown[];
  colors: Record<string, unknown>[];
  sizes: Record<string, unknown>[];
  banners: Banner[];
  collections: Collection[];
  bulkOrderTiers: BulkOrderTier[];
  storeSettings: StoreSettings;
  appliedPromo: AppliedPromo | null;
  setAppliedPromo: (promo: AppliedPromo | null) => void;
  refreshCategories: () => Promise<void>;
  refreshNav: () => Promise<void>;
  refreshProducts: () => Promise<boolean>;
  refreshBanners: () => Promise<void>;
  refreshCollections: () => Promise<void>;
  refreshBulkOrders: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  user: User | null;
  isAuthOpen: boolean;
  setIsAuthOpen: (open: boolean) => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isHydrated: boolean;
  addToCart: (p: Product, ci?: number, sz?: string, qty?: number, embroidery?: EmbroideryCustomizationInput) => void;
  updateCartQty: (index: number, delta: number) => void;
  removeFromCart: (index: number) => void;
  clearCart: () => void;
  toggleWishlist: (id: number | string, variantId?: string) => void;
  addProduct: (p: Product) => Promise<Product | null>;
  updateProduct: (p: Product) => Promise<void>;
  deleteProduct: (id: number) => Promise<void>;
  login: (email: string, pass: string, options?: LoginOptions) => Promise<boolean>;
  register: (f: string, l: string, e: string, p: string, ph: string) => Promise<boolean>;
  logout: () => void;
  toast: (msg: string, kind?: "ok" | "bad" | "") => void;
  toastMsg: string;
  toastKind: "ok" | "bad" | "";
  requestOtp: (email: string) => Promise<boolean>;
  loginWithOtp: (email: string, otp: string) => Promise<boolean>;
  loginWithGoogle: (idToken: string) => Promise<boolean>;
  updateAuth: (token: string, user: User) => void;
}

export const AppContext = createContext<AppContextType | null>(null);

type CartAction =
  | { type: "SET"; data: CartItem[] }
  | { type: "ADD"; p: Product; ci: number; sz: string; qty: number; embroidery?: EmbroideryCustomizationInput }
  | { type: "QTY"; index: number; delta: number }
  | { type: "DEL"; index: number }
  | { type: "CLR" };

function cartReducer(state: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case "SET":
      return Array.isArray(action.data)
        ? action.data.map((i) => ({ ...i, qty: Math.max(1, Number(i.qty) || 1) }))
        : [];
    case "ADD": {
      const { p, ci, sz, qty = 1, embroidery } = action;
      const numQty = Math.max(1, Number(qty) || 1);
      const embKey = embroidery ? `-emb-${(embroidery.line1 || '').trim()}-${(embroidery.line2 || '').trim()}-${embroidery.selectedOption || ''}` : '';
      const k = `${p.id}-${ci}-${sz}${embKey}`;
      const existing = state.find((i) => i.k === k);
      if (existing) {
        return state.map((i) => (i.k === k ? { ...i, qty: (Number(i.qty) || 1) + numQty } : i));
      }
      const col = p.clrs?.[ci] || p.clrs?.[0] || "#000";
      const extraPrice = embroidery?.totalEmbroideryPrice || 0;
      return [
        ...state,
        {
          ...p,
          price: p.price + extraPrice,
          k,
          col,
          colNm: p.clrNms?.[ci] || cn(col),
          size: sz,
          qty: numQty,
          variantId: resolveVariantId(p, sz, col),
          embroidery,
        },
      ];
    }
    case "QTY":
      return state
        .map((i, idx) => (idx === action.index ? { ...i, qty: Math.max(0, (Number(i.qty) || 0) + Number(action.delta)) } : i))
        .filter((i) => i.qty > 0);
    case "DEL":
      return state.filter((_, idx) => idx !== action.index);
    case "CLR":
      return [];
    default:
      return state;
  }
}

function persistAuth(token: string, authUser: User, options?: LoginOptions): boolean {
  if (options?.adminOnly && authUser.role !== "ADMIN") {
    clearToken();
    return false;
  }
  localStorage.setItem(TOKEN_KEY, token);
  return true;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Record<string, unknown>[]>([]);
  const [categoryTree, setCategoryTree] = useState<typeof HARDCODED_CATEGORIES>([]);
  const [navItems] = useState<unknown[]>([]);
  const [colors, setColors] = useState<Record<string, unknown>[]>([]);
  const [sizes, setSizes] = useState<Record<string, unknown>[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [appliedPromo, setAppliedPromoState] = useState<AppliedPromo | null>(null);

  const setAppliedPromo = useCallback((promo: AppliedPromo | null) => {
    setAppliedPromoState(promo);
    if (typeof window !== "undefined") {
      if (promo) {
        localStorage.setItem("medvastr_applied_promo", JSON.stringify(promo));
      } else {
        localStorage.removeItem("medvastr_applied_promo");
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("medvastr_applied_promo");
        if (saved) {
          const promo = JSON.parse(saved) as AppliedPromo;
          queueMicrotask(() => setAppliedPromoState(promo));
        }
      } catch {}
    }
  }, []);

  const [collections, setCollections] = useState<Collection[]>([]);
  const [bulkOrderTiers, setBulkOrderTiers] = useState<BulkOrderTier[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>({
    SHIPPING_BASE_FEE: "99",
    SHIPPING_FREE_THRESHOLD: "999",
    SHIPPING_PROMO_FREE_UNTIL: "",
    razorpay_key: ""
  });
  const [user, setUser] = useState<User | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [toastKind, setToastKind] = useState<"ok" | "bad" | "">("");

  const toast = useCallback((msg: string, kind: "ok" | "bad" | "" = "") => {
    setToastMsg(msg);
    setToastKind(kind);
    setTimeout(() => setToastMsg(""), 3200);
  }, []);

  const fetchMe = useCallback(async (token: string) => {
    try {
      const data = await apiJson<User>("/users/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (data.success && data.data) {
        setUser(data.data);
        try {
          const wish = await apiJson<WishlistEntry[]>("/users/me/wishlist", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (wish.success && Array.isArray(wish.data)) {
            setWishlist(wish.data.map((w) => (w.variantId && w.variantId !== "default") ? w.variantId : String(w.productId)));
          }
        } catch { /* ignore */ }

        // Fetch backend cart
        try {
          const cartRes = await apiJson<CartApiResponse>("/cart", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (cartRes.success && cartRes.data && Array.isArray(cartRes.data.items)) {
            const beCart = cartRes.data.items.map((i) => ({
              id: i.productId,
              k: i.id ? `be-item-${i.id}` : `${i.productId}-${i.colorName || i.colorHex || '0'}-${i.size}`,
              name: i.productName,
              short: i.productName,
              price: i.price,
              fab: null,
              type: "scrub suit", // Assumed default if backend doesn't provide it, or better yet, don't strict filter if missing
              gen: "",
              rating: 0,
              rev: 0,
              badge: "",
              clrs: i.colorHex ? [i.colorHex] : [],
              emo: "",
              bg: "",
              desc: "",
              fabD: "",
              stretch: "",
              pockets: 0,
              care: "",
              wt: "",
              fit: "",
              imgs: i.imageUrl ? [i.imageUrl] : [],
              col: i.colorHex || "#000",
              colNm: i.colorName || "Default",
              size: i.size || "",
              qty: i.quantity,
              variantId: i.variantId,
              embroidery: i.embroideryDetails ? parseEmbroideryCustomization(i.embroideryDetails) : undefined,
              embroideryPrice: i.embroideryPrice,
            }));
            dispatch({ type: "SET", data: beCart });
          }
        } catch { /* ignore */ }
      } else {
        clearToken();
        setUser(null);
        dispatch({ type: "CLR" });
      }
    } catch {
      clearToken();
      setUser(null);
      dispatch({ type: "CLR" });
    }
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      dispatch({ type: "CLR" });
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  useEffect(() => {
    const savedCart = localStorage.getItem("mv_cart");
    const savedWish = localStorage.getItem("mv_wish");
    const token = getToken();

    if (savedCart) {
      try {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) dispatch({ type: "SET", data: parsed });
      } catch {
        /* ignore corrupt cart */
      }
    }
    if (savedWish) {
      try {
        const parsed = JSON.parse(savedWish) as unknown;
        if (Array.isArray(parsed)) {
          const wishList = parsed.filter((item): item is string => typeof item === "string");
          queueMicrotask(() => setWishlist(wishList));
        }
      } catch {
        /* ignore corrupt wishlist */
      }
    }
    if (token) {
      const hydrateTimer = setTimeout(() => {
        fetchMe(token).finally(() => setIsHydrated(true));
      }, 0);
      return () => clearTimeout(hydrateTimer);
    } else {
      setTimeout(() => setIsHydrated(true), 0);
    }
  }, [fetchMe]);

  // Welcome & Login Discount Popup auto-trigger: 5s initial delay, 3 minutes quiet window if dismissed
  useEffect(() => {
    if (!isHydrated || user || isAuthOpen) return;
    if (typeof window === "undefined") return;
    if (localStorage.getItem("mv_user_completed_auth") === "true") return;

    const lastDismissed = localStorage.getItem("mv_welcome_dismissed_at");
    if (lastDismissed) {
      const elapsed = Date.now() - Number(lastDismissed);
      const reShowGap = 180000; // 3 minutes gap (180,000 ms)
      if (elapsed < reShowGap) {
        // User skipped within the last 3 minutes -> do not show
        return;
      }
    }

    const timer = setTimeout(() => {
      const currentToken = getToken();
      const isAuthDone = localStorage.getItem("mv_user_completed_auth") === "true";
      if (!currentToken && !isAuthDone) {
        setIsAuthOpen(true);
      }
    }, 5000);

    return () => clearTimeout(timer);
  }, [isHydrated, user, isAuthOpen]);

  const fetchCategories = useCallback(async () => {
    // Tree used for Admin/Filters is now hardcoded for absolute stability
    setCategoryTree(HARDCODED_CATEGORIES);

    try {
      const res = await fetch(`${API_BASE}/categories`);
      const d = await res.json();
      if (d.success && Array.isArray(d.data)) setCategories(d.data);
    } catch {
      /* non-blocking */
    }
  }, []);

  const fetchNav = useCallback(async () => {
    // Dynamic nav removed - using hardcoded NAV_DATA
  }, []);

  const fetchColors = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/colors`);
      const data = await res.json();
      if (Array.isArray(data)) setColors(data);
    } catch {
      /* non-blocking */
    }
  }, []);

  const fetchSizes = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/sizes`);
      const data = await res.json();
      if (Array.isArray(data)) setSizes(data);
    } catch {
      /* non-blocking */
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    try {
      const ts = new Date().getTime();
      const data = await apiJson<{ content: ApiProduct[] }>(`/products?size=500&t=${ts}`, { skipAuth: true });
      if (data.success && data.data?.content) {
        setProducts(data.data.content.map((p) => mapApiProduct(p)));
        return true;
      }
    } catch {
      /* non-blocking */
    }
    return false;
  }, []);

  const fetchBanners = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/banners`);
      const data = await res.json();
      if (Array.isArray(data)) setBanners(data);
    } catch {
      /* non-blocking */
    }
  }, []);

  const fetchCollections = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/collections`);
      const data = await res.json();
      if (Array.isArray(data)) setCollections(data);
    } catch {
      /* non-blocking */
    }
  }, []);

  const fetchBulkOrderTiers = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/bulk-orders/tiers`);
      const data = await res.json();
      if (Array.isArray(data)) setBulkOrderTiers(data);
    } catch {
      /* non-blocking */
    }
  }, []);

  const fetchSettings = useCallback(async () => {
    try {
      const [res1, res2, res3, res4] = await Promise.all([
        fetch(`${API_BASE}/settings/SHIPPING_BASE_FEE`),
        fetch(`${API_BASE}/settings/SHIPPING_FREE_THRESHOLD`),
        fetch(`${API_BASE}/settings/SHIPPING_PROMO_FREE_UNTIL`),
        fetch(`${API_BASE}/settings/razorpay-public-key`)
      ]);
      const [d1, d2, d3, d4] = await Promise.all([res1.json(), res2.json(), res3.json(), res4.json()]);
      setStoreSettings({
        SHIPPING_BASE_FEE: d1.data || "99",
        SHIPPING_FREE_THRESHOLD: d2.data || "999",
        SHIPPING_PROMO_FREE_UNTIL: d3.data ? d3.data.split('T')[0] : "",
        razorpay_key: d4.data || ""
      });
    } catch {
      /* non-blocking */
    }
  }, []);

  // Fetch data on mount - forcing refresh to load new image order logic
  useEffect(() => {
    const fetchInitialData = async () => {
      await Promise.all([
        fetchProducts(),
        fetchCategories(),
        fetchColors(),
        fetchSizes(),
        fetchBanners(),
        fetchCollections(),
        fetchBulkOrderTiers(),
        fetchSettings(),
      ]);
    };
    void fetchInitialData();
  }, [fetchProducts, fetchCategories, fetchColors, fetchSizes, fetchBanners, fetchCollections, fetchBulkOrderTiers, fetchSettings]);

  useEffect(() => {
    if (isHydrated) {
      localStorage.setItem("mv_cart", JSON.stringify(cart));
    }
  }, [cart, isHydrated]);

  useEffect(() => {
    if (isHydrated) {
      localStorage.setItem("mv_wish", JSON.stringify(wishlist));
    }
  }, [wishlist, isHydrated]);

  const login = async (email: string, pass: string, options?: LoginOptions) => {
    try {
      const data = await apiJson<{ token: string; user: User }>("/auth/login", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({ email, password: pass }),
      });
      if (data.success && data.data) {
        if (!persistAuth(data.data.token, data.data.user, options)) {
          toast("Access denied. Admin credentials required.", "bad");
          return false;
        }
        
        // Push local cart to backend if any
        if (cart.length > 0) {
          for (const item of cart) {
            try {
              await fetch(`${API_BASE}/cart/add`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.data.token}` },
                body: JSON.stringify({ productId: item.id, variantId: item.variantId, quantity: item.qty })
              });
            } catch {}
          }
        }

        setUser(data.data.user);
        await fetchMe(data.data.token); // this will pull the merged cart
        toast("Welcome back!", "ok");
        return true;
      }
      toast(data.message || "Invalid credentials", "bad");
    } catch {
      toast("Connection failed", "bad");
    }
    return false;
  };

  const requestOtp = async (email: string) => {
    try {
      const data = await apiJson<void>("/auth/otp-request", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({ email }),
      });
      if (data.success) {
        toast("OTP sent to your email", "ok");
        return true;
      }
      toast(data.message || "Failed to send OTP", "bad");
    } catch {
      toast("Connection failed", "bad");
    }
    return false;
  };

  const loginWithOtp = async (email: string, otpCode: string) => {
    try {
      const data = await apiJson<{ token: string; user: User }>("/auth/otp-login", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({ email, otpCode }),
      });
      if (data.success && data.data) {
        localStorage.setItem(TOKEN_KEY, data.data.token);
        setUser(data.data.user);
        toast("Login successful!", "ok");
        return true;
      }
      toast(data.message || "Invalid or expired OTP", "bad");
    } catch {
      toast("Connection failed", "bad");
    }
    return false;
  };

  const loginWithGoogle = async (idToken: string) => {
    try {
      const data = await apiJson<{ token: string; user: User }>("/auth/google", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({ idToken }),
      });
      if (data.success && data.data) {
        localStorage.setItem(TOKEN_KEY, data.data.token);
        setUser(data.data.user);
        toast("Google Login successful!", "ok");
        return true;
      }
      toast(data.message || "Google sign-in failed", "bad");
    } catch {
      toast("Connection failed", "bad");
    }
    return false;
  };

  const register = async (f: string, l: string, e: string, p: string, ph: string) => {
    try {
      const data = await apiJson<{ token: string; user: User }>("/auth/register", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({ firstName: f, lastName: l, email: e, password: p, phone: ph }),
      });
      if (data.success && data.data) {
        localStorage.setItem(TOKEN_KEY, data.data.token);
        setUser(data.data.user);
        toast("Registration successful!", "ok");
        return true;
      }
      toast(data.message || "Registration failed", "bad");
    } catch {
      toast("Connection failed", "bad");
    }
    return false;
  };

  const logout = () => {
    clearToken();
    setUser(null);
    dispatch({ type: "CLR" }); // Clear local cart on logout
    toast("Logged out successfully");
  };

  const updateAuth = useCallback((token: string, updatedUser: User) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(updatedUser);
  }, []);

  const addToCart = useCallback(async (p: Product, ci = 0, sz = "M", qty = 1, embroidery?: EmbroideryCustomizationInput) => {
    dispatch({ type: "ADD", p, ci, sz, qty, embroidery });
    setIsCartOpen(true);
    toast("Added to bag!", "ok");
    try {
      trackAddToCart(p, qty);
    } catch {}
    const token = getToken();
    if (token) {
      try {
        await fetch(`${API_BASE}/cart/add`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ productId: p.id, variantId: resolveVariantId(p, sz, p.clrs?.[ci] || "#000"), quantity: qty })
        });
      } catch {}
    }
  }, [toast]);

  const updateCartQty = useCallback(async (index: number, delta: number) => {
    const targetItem = cart[index];
    dispatch({ type: "QTY", index, delta });
    const token = getToken();
    if (token && targetItem) {
      const newQty = Math.max(0, (Number(targetItem.qty) || 0) + Number(delta));
      try {
        if (newQty === 0 && targetItem.id) {
          await fetch(`${API_BASE}/cart/item/${targetItem.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` }
          });
        } else {
          await fetch(`${API_BASE}/cart/add`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ productId: targetItem.id, variantId: targetItem.variantId, quantity: delta })
          });
        }
      } catch {}
    }
  }, [cart]);

  const removeFromCart = useCallback(async (index: number) => {
    const targetItem = cart[index];
    dispatch({ type: "DEL", index });
    const token = getToken();
    if (token && targetItem) {
      try {
        if (targetItem.id) {
          await fetch(`${API_BASE}/cart/item/${targetItem.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` }
          });
        }
      } catch {}
    }
  }, [cart]);

  const clearCart = useCallback(async () => {
    dispatch({ type: "CLR" });
    const token = getToken();
    if (token) {
      try {
        await fetch(`${API_BASE}/cart`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch {}
    }
  }, []);

  const toggleWishlist = useCallback(async (id: number | string, variantId?: string) => {
    const vId = variantId || String(id);
    const pid = String(id).includes('-') ? Number(String(id).split('-')[0]) : Number(id);

    let wasWished = false;
    setWishlist((prev) => {
      wasWished = prev.includes(vId);
      return wasWished ? prev.filter((x) => x !== vId) : [...prev, vId];
    });
    toast(wasWished ? "Removed from wishlist" : "Saved to wishlist ❤️", wasWished ? "" : "ok");
    if (user) {
      try {
        await apiJson(`/users/me/wishlist/${pid}?variantId=${encodeURIComponent(vId)}`, { method: "POST" });
      } catch {
        setWishlist((prev) => (wasWished ? [...prev, vId] : prev.filter((x) => x !== vId)));
      }
    }
  }, [toast, user]);

  const addProduct = async (p: Product) => {
    try {
      const data = await apiJson<ApiProduct>("/products", {
        method: "POST",
        body: JSON.stringify(toApiProductRequest(p)),
      });
      if (data.success && data.data) {
        const saved = mapApiProduct(data.data);
        setProducts((prev) => [saved, ...prev]);
        setTimeout(() => fetchProducts(), 500);
        return saved;
      }
    } catch {
      /* handled by caller */
    }
    return null;
  };

  const updateProduct = async (p: Product) => {
    try {
      const data = await apiJson<ApiProduct>(`/products/${p.id}`, {
        method: "PUT",
        body: JSON.stringify(toApiProductRequest(p)),
      });
      const updated = data.success && data.data
        ? mapApiProduct(data.data)
        : mapApiProduct({ ...p, description: p.desc, imageUrls: p.imgs });
      setProducts((prev) => prev.map((x) => (x.id === p.id ? updated : x)));
    } catch {
      /* non-blocking */
    }
  };

  const deleteProduct = async (id: number) => {
    try {
      await apiJson(`/products/${id}`, { method: "DELETE" });
      setProducts((prev) => prev.filter((x) => x.id !== id));
    } catch {
      /* non-blocking */
    }
  };

  return (
    <AppContext.Provider
      value={{
        cart,
        wishlist,
        products,
        categories,
        categoryTree,
        navItems,
        colors,
        sizes,
        banners,
        collections,
        bulkOrderTiers,
        storeSettings,
        appliedPromo,
        setAppliedPromo,
        user,
        isAuthOpen,
        setIsAuthOpen,
        isCartOpen,
        setIsCartOpen,
        isHydrated,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleWishlist,
        addProduct,
        updateProduct,
        deleteProduct,
        login,
        register,
        logout,
        requestOtp,
        loginWithOtp,
        loginWithGoogle,
        toast,
        toastMsg,
        toastKind,
        updateAuth,
        refreshCategories: fetchCategories,
        refreshNav: fetchNav,
        refreshProducts: fetchProducts,
        refreshBanners: fetchBanners,
        refreshCollections: fetchCollections,
        refreshBulkOrders: fetchBulkOrderTiers,
        refreshSettings: fetchSettings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within AppProvider");
  return context;
}
