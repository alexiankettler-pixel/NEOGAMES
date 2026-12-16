import Link from "next/link";
import { GAMES } from "@/lib/games";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/config";
import { AdSlot } from "@/components/AdSlot";
import { DailyBonus } from "@/components/DailyBonus";

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>
          Bienvenue sur <span className="grad">{SITE_NAME}</span>
        </h1>
        <p>{SITE_TAGLINE}</p>
        <DailyBonus />
      </section>

      <AdSlot />

      <section className="grid">
        {GAMES.map((g) => (
          <Link key={g.slug} href={`/play/${g.slug}`} className="card" style={{ background: g.gradient }}>
            <div className="card-emoji">{g.emoji}</div>
            <span className="tag">{g.genre}</span>
            <h2>{g.title}</h2>
            <p>{g.tagline}</p>
            <span className="btn small">Jouer</span>
          </Link>
        ))}
        <div className="card soon">
          <div className="card-emoji">✨</div>
          <h2>{GAMES.length === 0 ? "Les jeux arrivent bientôt" : "Bientôt…"}</h2>
          <p>De nouveaux jeux arrivent. Crée un compte pour ne rien perdre de ta progression.</p>
        </div>
      </section>
    </>
  );
}
