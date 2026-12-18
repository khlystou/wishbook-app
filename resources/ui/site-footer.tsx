export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div>
          <span>© {new Date().getFullYear()} Мастер желаний</span>
          <div className="footer-details">
            <div>УНП: MA4799624</div>
            <div>Регистрация в качестве плательщика налога на профессиональный доход.</div>
          </div>
        </div>
        <a className="footer-payment-logo" href="https://express-pay.by/?ref_code=d84bace0e33e"
          target="_blank" rel="noopener noreferrer">
          <img src="https://express-pay.by/brandbook/logo.png"
            alt="Сервис «Экспресс Платежи»" title="Сервис «Экспресс Платежи»" />
        </a>
      </div>
    </footer>
  );
}
