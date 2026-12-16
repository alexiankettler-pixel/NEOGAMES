"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "./AuthProvider";
import { useAdConsent } from "./Consent";

const CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
const SLOT = process.env.NEXT_PUBLIC_ADSENSE_SLOT;

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

// Bannière Google AdSense. Masquée pour les abonnés Premium.
export function AdSlot({ className = "" }: { className?: string }) {
  const { profile } = useAuth();
  const consent = useAdConsent();
  const pushed = useRef(false);
  const configured = Boolean(CLIENT && SLOT && CLIENT !== "ca-pub-XXXXXXXXXXXXXXXX");

  useEffect(() => {
    if (!configured || consent !== "granted" || pushed.current || profile.premium) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* bloqueur de pub : on ignore */
    }
  }, [configured, consent, profile.premium]);

  if (profile.premium) return null;

  if (!configured) {
    // En développement, on montre où la pub apparaîtra. En production sans config : rien.
    return process.env.NODE_ENV === "development" ? (
      <div className={`adslot placeholder ${className}`}>Espace publicitaire AdSense (configure NEXT_PUBLIC_ADSENSE_CLIENT et NEXT_PUBLIC_ADSENSE_SLOT)</div>
    ) : null;
  }

  if (consent !== "granted") return null;

  return (
    <div className={`adslot ${className}`}>
      <span className="adlabel">Publicité</span>
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={CLIENT}
        data-ad-slot={SLOT}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
