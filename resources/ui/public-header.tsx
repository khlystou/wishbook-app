import { Menu, Star, X } from "lucide-react";
import { useId, useRef, useState } from "react";

const links = [["/", "Главная"], ["/about", "О проекте"], ["/reviews", "Отзывы"], ["/faq", "FAQ"]];

export default function PublicHeader({ current = window.location.pathname }: { current?: string }) {
  const [open, setOpen] = useState(false);
  const navigationId = useId();
  const toggle = useRef<HTMLButtonElement>(null);

  return <header className="landing-header public-header" onKeyDown={(event) => {
    if (open && event.key === "Escape") {
      setOpen(false);
      toggle.current?.focus();
    }
  }}>
    <a className="brand" href="/"><span className="brand-mark"><Star size={19} fill="currentColor" aria-hidden="true" /></span>Мастер желаний</a>
    <button ref={toggle} type="button" className="public-menu-toggle" aria-expanded={open} aria-controls={navigationId}
      aria-label={open ? "Закрыть меню" : "Открыть меню"} onClick={() => setOpen(!open)}>
      {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
    </button>
    <nav id={navigationId} className={open ? "public-navigation is-open" : "public-navigation"} aria-label="Основное меню">
      {links.map(([url, label]) =>
        <a key={url} href={url} aria-current={current === url ? "page" : undefined}>{label}</a>)}
    </nav>
  </header>;
}
