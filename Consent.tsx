"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Script from "next/script";
import Link from "next/link";

type ConsentValue = "granted" | "denied" | null;
const ConsentContext = createContext<ConsentValue>(null);
export const useAdConsent = () => useContext(ConsentContext);

const KEY = "neoarcade:ad-consent";
const ADSENSE = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

// Bandeau de consentement : la publicité (cookies) n'est chargée qu'après un "Accepter".
// Pour l'AdSense en Europe, utilise aussi le CMP certifié Google (Funding Choices, gratuit dans AdSense).
export function ConsentProvider({ children }: { children: React.ReactNode }) {
  const [value, setValue] = useState<ConsentValue>(null);
  const [asked, setAsked] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem(KEY) as ConsentValue;
    if (saved === "granted" || saved === "denied") setValue(saved);
    else setAsked(false);
  }, []);

  const choose = (v: "granted" | "denied") => {
    localStorage.setItem(KEY, v);
    setValue(v);
    setAsked(true);
  };

  return (
    <ConsentContext.Provider value={value}>
      {children}
      {value === "granted" && ADSENSE && ADSENSE !== "ca-pub-XXXXXXXXXXXXXXXX" && (
        <Script
          async
          strategy="afterInteractive"
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE}`}
          crossOrigin="anonymous"
        />
      )}
      {!asked && (
        <div className="consent" role="dialog" aria-label="Consentement publicité">
          <p>
            Nous utilisons des cookies publicitaires pour financer le site gratuit. Tu peux refuser : tu verras moins de
            pubs personnalisées, mais tu pourras jouer normalement. <Link href="/legal">En savoir plus</Link>
          </p>
          <div className="row">
            <button className="btn ghost" onClick={() => choose("denied")}>Refuser</button>
            <button className="btn" onClick={() => choose("granted")}>Accepter</button>
          </div>
        </div>
      )}
    </ConsentContext.Provider>
  );
}
