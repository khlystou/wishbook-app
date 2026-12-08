export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <span>© {new Date().getFullYear()} Мастер желаний</span>
        <small>Сайт предоставляется «как есть», без гарантий.</small>
      </div>
    </footer>
  );
}
