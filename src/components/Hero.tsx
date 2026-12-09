"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";

function getMobileImageUrl(desktopUrl: string | null): string | null {
  if (!desktopUrl) return null;
  const dotIndex = desktopUrl.lastIndexOf(".");
  if (dotIndex === -1) return desktopUrl;
  const extension = desktopUrl.slice(dotIndex);
  const base = desktopUrl.slice(0, dotIndex);
  if (base.endsWith("-mob")) return desktopUrl;
  return `${base}-mob${extension}`;
}

interface HeroProps {
  onShop: () => void;
}

interface HomeBanner {
  id: number;
  isActive: boolean;
  position: string;
  imageUrl: string;
  linkUrl?: string;
  title?: string;
}

export default function Hero({ onShop }: HeroProps) {
  void onShop;
  const [cur, setCur] = useState(0);
  const [au, setAu] = useState(true);
  const S3_BASE = "https://d2tnzshqdaedbc.cloudfront.net";
  const [dynamicSlides] = useState([
    { base: `${S3_BASE}/home-hero-1` },
    { base: `${S3_BASE}/home-hero-2` },
    { base: `${S3_BASE}/home-hero-3` }
  ]);
  const t = useRef<NodeJS.Timeout | null>(null);

  const { banners } = useApp();
  
  // Filter active banners for the top slot (HOME_TOP)
  const homeBanners = (banners || []).filter(
    (b: HomeBanner) => b.isActive && b.position === "HOME_TOP"
  );

  // Use dynamic banners if uploaded; otherwise fall back to default slides
  const slides = homeBanners.length > 0 
    ? homeBanners.map((b: HomeBanner) => ({
        id: b.id,
        src: b.imageUrl,
        srcMob: getMobileImageUrl(b.imageUrl),
        base: null,
        link: b.linkUrl || null,
        title: b.title
      }))
    : dynamicSlides.map((s, i) => ({
        id: `fallback-${i}`,
        src: null,
        srcMob: null,
        base: s.base,
        link: "/products",
        title: "Hero Promotional Banner"
      }));

  useEffect(() => {
    if (!au || slides.length <= 1) return;
    t.current = setInterval(() => setCur((c) => (c + 1) % slides.length), 6000);
    return () => {
      if (t.current) clearInterval(t.current);
    };
  }, [au, cur, slides.length]);

  const go = (d: number) => {
    if (slides.length <= 1) return;
    setCur((cur + d + slides.length) % slides.length);
    setAu(false);
    setTimeout(() => setAu(true), 10000);
  };

  return (
    <div className="hero">
      <div className="hero-track" style={{ transform: `translateX(-${cur * 100}%)` }}>
        {slides.map((s, i) => {
          const isFirst = i === 0;
          const content = s.src ? (
            <picture className="hero-picture" style={{ display: "block", width: "100%" }}>
              <source media="(max-width: 768px)" srcSet={s.srcMob || s.src} />
              <img
                src={s.src}
                alt={s.title || "Hero Promotional Banner"}
                fetchPriority={isFirst ? "high" : "auto"}
                loading={isFirst ? "eager" : "lazy"}
                style={{ width: "100%", height: "auto", display: "block" }}
              />
            </picture>
          ) : s.base ? (
            <SmartSlide base={s.base} isFirst={isFirst} />
          ) : null;

          return (
            <div className="hero-slide" key={s.id}>
              {s.link ? (
                <Link href={s.link} style={{ display: "block", width: "100%", height: "100%" }}>
                  {content}
                </Link>
              ) : (
                content
              )}
            </div>
          );
        })}
      </div>
      {slides.length > 1 && (
        <>
          <button className="hero-arr hero-p" onClick={() => go(-1)} aria-label="Previous slide">
            ‹
          </button>
          <button className="hero-arr hero-n" onClick={() => go(1)} aria-label="Next slide">
            ›
          </button>
        </>
      )}

      <style jsx>{`
        .slide-stats-glass {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 15px;
          padding: 24px;
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.2);
          border-radius: 20px;
          max-width: 320px;
        }
        .sst-g {
          text-align: center;
        }
        .sst-n {
          font-size: 24px;
          font-weight: 800;
          color: white;
          display: block;
        }
        .sst-l {
          font-size: 11px;
          color: rgba(255, 255, 255, 0.8);
          text-transform: uppercase;
          letter-spacing: 1px;
          margin-top: 4px;
        }
        @media (max-width: 768px) {
           .slide-stats-glass {
              margin: 40px auto 0;
              grid-template-columns: repeat(4, 1fr);
              max-width: 100%;
              padding: 15px;
              border-radius: 12px;
            }
            .sst-n { font-size: 18px; }
            .sst-l { font-size: 9px; }
            .slide-h1 { font-size: 32px; line-height: 1.1; }
        }
      `}</style>
    </div>
  );
}

// SmartSlide: Uses HTML5 picture element with fetchPriority="high" for fast LCP
function SmartSlide({ base, isFirst = false }: { base: string; isFirst?: boolean }) {
  const [src, setSrc] = useState(base + ".jpg");
  const [srcMob, setSrcMob] = useState(base + "-mob.jpg");

  const tryNext = () => {
    if (src.endsWith(".jpg")) { setSrc(base + ".png"); }
    else if (src.endsWith(".png")) { setSrc(base + ".webp"); }
  };

  const tryNextMob = () => {
    if (srcMob.endsWith(".jpg")) { setSrcMob(base + "-mob.png"); }
    else if (srcMob.endsWith(".png")) { setSrcMob(base + "-mob.webp"); }
  };

  return (
    <picture className="hero-picture" style={{ display: "block", width: "100%" }}>
      <source media="(max-width: 768px)" srcSet={srcMob} onError={tryNextMob} />
      <img
        src={src}
        alt="Hero Promotional Banner"
        onError={tryNext}
        fetchPriority={isFirst ? "high" : "auto"}
        loading={isFirst ? "eager" : "lazy"}
        style={{ width: "100%", height: "auto", display: "block" }}
      />
    </picture>
  );
}
