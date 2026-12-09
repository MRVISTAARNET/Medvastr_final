declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: Array<Record<string, unknown>>;
  }
}

export const trackMetaEvent = (event: string, data?: Record<string, unknown>) => {
  if (typeof window !== "undefined" && window.fbq) {
    try {
      if (data) {
        window.fbq("track", event, data);
      } else {
        window.fbq("track", event);
      }
    } catch (e) {
      console.warn("[MetaPixel] Event tracking error:", e);
    }
  }
};

/** Standard Meta Pixel E-Commerce Events */
export const trackViewContent = (product: { id: number; name: string; price: number; categoryName?: string }) => {
  trackMetaEvent("ViewContent", {
    content_name: product.name,
    content_category: product.categoryName || "Medical Apparel",
    content_ids: [String(product.id)],
    content_type: "product",
    value: product.price,
    currency: "INR",
  });
};

export const trackAddToCart = (product: { id: number; name: string; price: number }, qty: number = 1) => {
  trackMetaEvent("AddToCart", {
    content_name: product.name,
    content_ids: [String(product.id)],
    content_type: "product",
    value: product.price * qty,
    currency: "INR",
  });
};

export const trackInitiateCheckout = (
  cart: Array<{ id: number; price: number; qty: number }>,
  totalValue: number
) => {
  const contentIds = Array.from(new Set(cart.map((i) => String(i.id))));
  const numItems = cart.reduce((a, b) => a + (b.qty || 1), 0);

  trackMetaEvent("InitiateCheckout", {
    content_ids: contentIds,
    content_type: "product",
    num_items: numItems,
    value: totalValue,
    currency: "INR",
  });
};

export const trackPurchase = (
  orderId: string | number,
  totalValue: number,
  cart: Array<{ id: number; price: number; qty: number }>
) => {
  const contentIds = Array.from(new Set((cart || []).map((i) => String(i.id))));
  const numItems = (cart || []).reduce((a, b) => a + (b.qty || 1), 0);

  // Track Meta Pixel Purchase with 100% Meta Catalog content_ids matching
  trackMetaEvent("Purchase", {
    content_ids: contentIds.length > 0 ? contentIds : undefined,
    content_type: "product",
    value: totalValue,
    currency: "INR",
    order_id: String(orderId),
    num_items: numItems,
  });

  // Track Google Ads Conversion Event
  if (typeof window !== "undefined" && window.gtag) {
    try {
      window.gtag("event", "conversion", {
        send_to: "AW-18377676045/WkFcCMSNpeccEI2qlLtE",
        value: Number(totalValue),
        currency: "INR",
        transaction_id: String(orderId),
      });
    } catch (e) {
      console.warn("[GoogleAds] Purchase conversion tracking error:", e);
    }
  }

  // Track Google Tag Manager (GTM) & GA4 Ecommerce Purchase Event via dataLayer
  if (typeof window !== "undefined") {
    try {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
        event: "purchase",
        ecommerce: {
          transaction_id: String(orderId),
          value: Number(totalValue),
          currency: "INR",
          items: (cart || []).map((i: { id: number; name?: string; short?: string; price: number; qty?: number }) => ({
            item_id: String(i.id),
            item_name: i.name || i.short || "Medical Apparel",
            price: Number(i.price),
            quantity: Number(i.qty || 1),
          })),
        },
      });
    } catch (e) {
      console.warn("[GTM] Purchase dataLayer error:", e);
    }
  }
};

export const trackSearch = (searchQuery: string) => {
  if (searchQuery && searchQuery.trim()) {
    trackMetaEvent("Search", {
      search_string: searchQuery.trim(),
    });
  }
};
