import Logo from "./Logo";
import SearchBar from "./SearchBar";
import ProfileDropdown from "./ProfileDropdown";
import OwnedProfileSelector from './OwnedProfileSelector';

function Navbar({ currentPage, setCurrentPage, onEditProfile, onLogout, onNewProfile, logoutBusy, unreadNotificationCount = null, notificationsOpen = false, onToggleNotifications, mobileNavOpen = false, onToggleMobileNav }) {
  return (
    <nav className="navbar" aria-label="Application controls">
      <button
        type="button"
        className="navbar-menu-toggle"
        aria-expanded={mobileNavOpen}
        aria-controls="primary-sidebar"
        aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
        onClick={onToggleMobileNav}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </button>

      <div className="navbar-brand">
        <Logo variant="compact" size={36} />
      </div>

      <SearchBar currentPage={currentPage} onNavigate={setCurrentPage} />
      <OwnedProfileSelector onNewProfile={onNewProfile} />

      <button
        type="button"
        className="navbar-bell"
        aria-expanded={notificationsOpen}
        aria-haspopup="dialog"
        aria-label={unreadNotificationCount === null ? 'Notifications' : `Notifications, ${unreadNotificationCount} unread`}
        title={unreadNotificationCount === null ? 'Notifications' : `${unreadNotificationCount} unread notifications`}
        onClick={onToggleNotifications}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadNotificationCount > 0 && <span className="navbar-notification-count" aria-hidden="true">
          {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
        </span>}
      </button>

      <ProfileDropdown
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        onEditProfile={onEditProfile}
        onLogout={onLogout}
        logoutBusy={logoutBusy}
      />
    </nav>
  );
}

export default Navbar;
