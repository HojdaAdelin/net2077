import '../styles/AccountLayout.css';

export default function AccountLayout({ children, details }) {
  return (
    <section className="account-page">
      <div className="account-layout">
        <aside className="account-brand">
          <div className="account-orbit" aria-hidden="true">
            <img src="/logo-main.png" alt="" />
          </div>
          <div className="account-wordmark">net2077</div>
          {details}
        </aside>
        <div className="account-content">{children}</div>
      </div>
    </section>
  );
}
