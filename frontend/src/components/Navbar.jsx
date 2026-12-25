export default function Navbar({
  activeView,
  onChangeView,
  isOnline,
  onToggleOnline,
  waitingReviewCount,
}) {
  return (
    <header className="sl-topbar">
      <div className="sl-topbar-left">
        <div className="sl-brand">
          <img src="/favicon.svg" alt="JaksuHealth" className="sl-brand-logo" />
          <span className="sl-brand-main">SecondLook</span>
          <span className="sl-brand-div" aria-hidden="true">|</span>
          <span className="sl-brand-sub">
            {activeView === 'outreach' ? 'Outreach round' : 'Ophthalmologist review'}
          </span>
        </div>
      </div>

      <nav className="sl-nav" aria-label="Workspace">
        <button
          type="button"
          className={`sl-nav-btn ${activeView === 'outreach' ? 'is-active' : ''}`}
          aria-current={activeView === 'outreach' ? 'page' : undefined}
          onClick={() => onChangeView('outreach')}
        >
          Outreach Screening
        </button>

        <button
          type="button"
          className={`sl-nav-btn ${activeView === 'review' ? 'is-active' : ''}`}
          aria-current={activeView === 'review' ? 'page' : undefined}
          onClick={() => onChangeView('review')}
        >
          <span>Ophthalmologist Review</span>
          {waitingReviewCount > 0 && (
            <span className="sl-nav-count">{waitingReviewCount}</span>
          )}
        </button>
      </nav>

      <button
        type="button"
        className="sl-conn-btn"
        onClick={onToggleOnline}
        title="Switch between Offline field mode and Online sync mode"
      >
        <span className={`sl-conn-dot ${isOnline ? 'is-online' : 'is-offline'}`} aria-hidden="true" />
        <span>{isOnline ? 'Online' : 'Offline'}</span>
      </button>
    </header>
  )
}
