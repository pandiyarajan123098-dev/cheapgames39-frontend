import React from "react";

/**
 * Clean full-screen loading spinner displayed while page or auth data loads.
 */
export const StoreLoader = ({ label = "Loading..." }) => (
  <div
    className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center gap-3 px-6 select-none"
    role="status"
    aria-live="polite"
    aria-label={label}
  >
    <div
      className="w-10 h-10 rounded-full border-[3px] border-[#E5E5E5] border-t-[#E10600] animate-spin"
      aria-hidden="true"
    />
    {label && (
      <p className="text-xs font-semibold tracking-wide text-[#666666]">
        {label}
      </p>
    )}
  </div>
);

export default StoreLoader;
