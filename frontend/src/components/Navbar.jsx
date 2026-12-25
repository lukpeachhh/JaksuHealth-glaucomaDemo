/**
 * Floating glass bar. The centre control switches between two mockup screens; in the
 * planned system they are separate applications (field laptop, and review portal on ECS).
 */
export default function Navbar({ activeView, onChangeView, isOnline, onToggleOnline, waitingReviewCount }) {
  const isOutreach = activeView === 'outreach'

  return (
    <header className="sl-topbar">
      <div className="sl-brand">
        <img src="/favicon.svg" alt="JaksuHealth" className="sl-brand-logo" />
        <span className="sl-brand-main">SecondLook</span>
        <span className="sl-brand-div" aria-hidden="true">|</span>
        <span className="sl-brand-sub">{isOutreach ? 'Outreach round' : 'Ophthalmologist review'}</span>
      </div>

      <nav className="sl-nav" aria-label="Mockup screen">
        <button
          type="button"
          className={`sl-nav-btn ${isOutreach ? 'is-active' : ''}`}
          aria-current={isOutreach ? 'page' : undefined}
          onClick={() => onChangeView('outreach')}
        >
          Field laptop
        </button>
        <button
          type="button"
          className={`sl-nav-btn ${isOutreach ? '' : 'is-active'}`}
          aria-current={isOutreach ? undefined : 'page'}
          onClick={() => onChangeView('review')}
        >
          <span>Review portal</span>
          {waitingReviewCount > 0 && <span className="sl-nav-count">{waitingReviewCount}</span>}
        </button>
      </nav>

      <div className="sl-topbar-end">
        <strong className="sl-mock-badge">CONCEPT MOCKUP</strong>
        {isOutreach ? (
          <button
            type="button"
            className="sl-conn-btn"
            onClick={onToggleOnline}
            title="Switch between Offline field mode and Online sync mode"
          >
            <span className={`sl-conn-dot ${isOnline ? 'is-online' : 'is-offline'}`} aria-hidden="true" />
            <span>{isOnline ? 'Online' : 'Offline'}</span>
          </button>
        ) : (
          <span className="sl-conn-btn">
            <span className="sl-conn-dot is-online" aria-hidden="true" />
            <span>Online</span>
          </span>
        )}
      </div>
    </header>
  )
}
