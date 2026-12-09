export const B = {
  name: "Medvarn",
  phone1: "8976488911",
  phone2: "8976488911",
  landline: "022 46089785",
  email: "info@medvarn.com",
  addr: "Gagan Shopping Arcade Lower Level Shop No 1, Krishna Vatika Marg, Gokuldham, Goregaon East, Mumbai – 400063",
  ig: "https://www.instagram.com/medvarn/",
  fb: "https://www.facebook.com/medvarn/",
  li: "https://www.linkedin.com/company/medvarn/",
};

export const COLS = [
  { n: "White", h: "#ffffff" },
  { n: "Milky White", h: "#ffffff" },
  { n: "Dark Blue", h: "#1a2b4a" },
  { n: "Light Blue", h: "#add8e6" },
  { n: "Maroon", h: "#5A1D2B" },
  { n: "Maroon", h: "#800000" },
  { n: "Maroon", h: "#800020" },
  { n: "Wine", h: "#3D274E" },
];

export const SIZES = ["XS", "S", "M", "L", "XL", "2XL"];

export const cn = (h: string) => COLS.find((c) => c.h === h)?.n || "Default";

export interface Product {
  id: number;
  slug?: string;
  name: string;
  short: string;
  fab: string | null;
  type: string;
  gen: string;
  price: number;
  origPrice?: number;
  rating: number;
  rev: number;
  badge: string;
  clrs: string[];
  clrNms?: string[];
  /** Per-color image galleries keyed by color hex */
  clrImgs?: Record<string, string[]>;
  /** Raw API variants (size × color) */
  variants?: ProductVariant[];
  emo: string;
  bg: string;
  categoryIds?: string;
  desc: string;
  fabD: string;
  stretch: string;
  pockets: number;
  care: string;
  wt: string;
  fit: string;
  imgs: string[];
  catId?: number;
  subcategoryId?: number;
  childCategoryId?: number;
  categoryName?: string;
  subcategoryName?: string;
  childCategoryName?: string;
  sku?: string;
  styleId?: string;
  style?: string;
  brand?: string;
  sizes?: string[];
  barcode?: string;
  stock?: number;
  sold?: number;
  returned?: number;
  active?: boolean;
  videoUrl?: string;
  createdAt?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  tax?: number;
  shortDescription?: string;
  material?: string;
  tags?: string;
  codDisabled?: boolean;
  embroideryEnabled?: boolean;
  embroideryConfig?: string;
  displayColorHex?: string;
  mrp?: number;
  cat?: string | number;
  description?: string;
  fabric?: string;
  gender?: string;
  emoji?: string;
  bgColor?: string;
  fabricDetail?: string;
  stretchType?: string;
  pocketCount?: number;
  careInstructions?: string;
  weight?: string;
  originalPrice?: number;
  categoryId?: number;
}

export interface ProductVariant {
  id?: number;
  size?: string;
  colorName?: string;
  colorHex?: string;
  colorCode?: string;
  imageUrl?: string;
  stock?: number;
  sku?: string;
  [key: string]: unknown;
}

export interface ProductImage {
  imageUrl?: string;
  url?: string;
  primary?: boolean;
  colorHex?: string;
  colorCode?: string;
  [key: string]: unknown;
}

export interface ApiProduct {
  id: number;
  name?: string;
  shortName?: string;
  slug?: string;
  description?: string;
  shortDescription?: string;
  fabric?: string;
  type?: string;
  gender?: string;
  price?: number;
  originalPrice?: number;
  mrp?: number;
  rating?: number;
  reviewCount?: number;
  badge?: string;
  emotion?: string;
  background?: string;
  categoryIds?: string;
  categoryId?: number;
  subcategoryId?: number;
  childCategoryId?: number;
  categoryName?: string;
  subcategoryName?: string;
  childCategoryName?: string;
  sku?: string;
  styleId?: string;
  style?: string;
  brand?: string;
  sizes?: string[];
  variants?: ProductVariant[];
  images?: ProductImage[];
  imageUrls?: string[];
  videoUrl?: string;
  active?: boolean;
  createdAt?: string;
  emoji?: string;
  bgColor?: string;
  fabricDetail?: string;
  stretchType?: string;
  pocketCount?: number;
  careInstructions?: string;
  weight?: string;
  fit?: string;
  barcode?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  tax?: number;
  tags?: string;
  codDisabled?: boolean;
  embroideryEnabled?: boolean;
  embroideryConfig?: string;
  [key: string]: unknown;
}





export const fmt = (n: number) => {
  if (n === null || n === undefined || isNaN(n)) return "₹ 0";
  const val = Math.round(Number(n));
  return "₹ " + val.toLocaleString("en-IN");
};
export const fmtNum = (n: number) => Number(n || 0).toLocaleString("en-IN");
export const fmtDate = (d: string | Date) => {
  if (!d) return "—";
  const str = typeof d === "string" && !d.endsWith("Z") && !d.includes("+") ? d + "Z" : d;
  return new Date(str).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
};
export const fmtDateTime = (d: string | Date) => {
  if (!d) return "—";
  const str = typeof d === "string" && !d.endsWith("Z") && !d.includes("+") ? d + "Z" : d;
  const dateObj = new Date(str);
  const dateStr = dateObj.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  const timeStr = dateObj.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
  return `${dateStr} ${timeStr}`;
};

// Common Admin Interfaces
export interface AdminStats {
  revenue: number; orders: number; customers: number; products: number;
  pendingOrders: number; avgOrder: number; growth: number; ratingAvg: number;
}
export interface AdminOrder { id: number; num: string; customer: string; email: string; items: number; total: number; status: string; date: string; city: string; payment: string; }
export interface AdminPromo { id: number; code: string; discount: number; type: string; minOrder: number; uses: number; maxUses: number; active: boolean; expiry: string; }
export interface AdminRevenue { m: string; v: number; }
export interface AdminTopProduct { name: string; sales: number; revenue: number; emoji: string; }
export interface AdminCustomer { id: number; name: string; email: string; phone: string; orders: number; spent: number; city: string; joined: string; role: string; }
export interface AdminReview { id: number; product: string; customer: string; rating: number; text: string; date: string; status: string; }

export const INITIAL_ADMIN_DATA: {
  stats: AdminStats;
  monthlyRevenue: AdminRevenue[];
  topProducts: AdminTopProduct[];
  orders: AdminOrder[];
  products: Product[];
  customers: AdminCustomer[];
  promos: AdminPromo[];
  reviews: AdminReview[];
} = {
  stats: { revenue: 0, orders: 0, customers: 0, products: 0, pendingOrders: 0, avgOrder: 0, growth: 0, ratingAvg: 0 },
  monthlyRevenue: [],
  topProducts: [],
  orders: [],
  products: [],
  customers: [],
  promos: [],
  reviews: []
};
