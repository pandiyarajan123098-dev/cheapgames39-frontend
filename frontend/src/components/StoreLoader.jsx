import React, { useEffect, useState } from "react";
import { subscribeColdStart } from "../utils/apiCache";

/**
 * Clean full-screen loading spinner displayed while page or auth data loads.
 * Automatically surfaces a helpful Render cold-start message when the backend is waking up.
 */
export const StoreLoader = ({ label = "Loading..." }) => {
  const [wakingUp, setWakingUp] = useState(false);

  useEffect(() => subscribeColdStart(setWakingUp), []);

  return (
    <div
      className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center gap-3 px-6 select-none text-center"
      role="status"
      aria-live="polite"
      aria-label={wakingUp ? "Waking up game server" : label}
    >
      <div
        className="w-10 h-10 rounded-full border-[3px] border-[#E5E5E5] border-t-[#E10600] animate-spin"
        aria-hidden="true"
      />
      {label && (
        <p className="text-xs font-semibold tracking-wide text-[#666666]">
          {wakingUp ? "Waking up game server..." : label}
        </p>
      )}
      {wakingUp && (
        <p className="text-[11px] text-[#888888] max-w-xs">
          Free hosting can take 20–40 seconds on first visit. Please hold on.
        </p>
      )}
    </div>
  );
};

export default StoreLoader;
