import React from "react";

export default function Logo({ className }: { className?: string }) {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  return (
    <div className={`flex items-center justify-center ${className || ""}`}>
      <img src={`${basePath}/logo.svg`} alt="Hexfactor Logo" className="h-full w-full object-contain text-primary" />
    </div>
  );
}
