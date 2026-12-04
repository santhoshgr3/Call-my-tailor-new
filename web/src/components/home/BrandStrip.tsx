"use client";

import { useRef } from "react";

export function BrandStrip({
  brands,
  bg,
}: {
  brands: { id: string; name: string; logoUrl: string }[];
  bg?: string;
}) {
  const railRef = useRef<HTMLDivElement>(null);

  return (
    <div className="relative overflow-hidden rounded">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={bg || "/fabric-bg.jpg"}
        alt="Our fabric brands"
        className="h-[220px] w-full object-cover sm:h-[280px] md:h-[340px]"
      />
      <div className="absolute inset-x-0 bottom-0 bg-black/55 py-4">
        <div className="flex items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <div ref={railRef} className="no-scrollbar flex flex-1 gap-3 overflow-x-auto scroll-smooth">
            {brands.map((b) => (
              <div
                key={b.id}
                className="flex h-16 w-[100px] shrink-0 items-center justify-center bg-white p-2 sm:w-[120px]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.logoUrl} alt={b.name} className="h-full w-full object-contain" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
