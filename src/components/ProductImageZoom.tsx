"use client";

import React from "react";
import Image from "next/image";

interface ProductImageZoomProps {
    src: string;
    alt?: string;
    className?: string;
    onError?: () => void;
}

export default function ProductImageZoom({ src, alt, className, onError }: ProductImageZoomProps) {
    return (
        <div
            className={className}
            style={{
                position: 'relative',
                overflow: 'hidden',
                cursor: 'zoom-in',
                width: '100%',
                height: '100%',
            }}
        >
            <Image
                src={src}
                alt={alt || "Product Image"}
                onError={onError}
                fill
                sizes="100vw"
                unoptimized
                style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: 'top center',
                    display: 'block',
                }}
            />
        </div>
    );
}
