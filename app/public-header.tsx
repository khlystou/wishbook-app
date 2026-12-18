import { Star } from "lucide-react";

export default function PublicHeader({ current }: { current?: string }) {
  return <header className="landing-header public-header">
    <a className="brand" href="/"><span className="brand-mark"><Star size={19} fill="currentColor" aria-hidden="true" /></span>Мастер желаний</a>
    <nav aria-label="Основное меню">
      {[["/about", "О проекте"], ["/reviews", "Отзывы"], ["/faq", "FAQ"]].map(([url, label]) =>
        <a key={url} href={url} aria-current={current === url ? "page" : undefined}>{label}</a>)}
    </nav>
  </header>;
}
