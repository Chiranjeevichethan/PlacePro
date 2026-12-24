import IconMark from "./IconMark";
import Logo from "./Logo";
import { appHrefForPage, handleAppLinkClick } from "../services/appRoutes.js";

const menuItems = [
  { page: "dashboard", label: "Dashboard", icon: "dashboard" },
  { page: "profile", label: "Student Profile", icon: "profile" },
  { page: "prediction", label: "Placement Prediction", icon: "prediction" },
  { page: "salary", label: "Salary Prediction", icon: "salary" },
  { page: "readiness", label: "Career Readiness", icon: "academic" },
  { page: "mocktests", label: "Mock Tests", icon: "mocktest" },
  { page: "companies", label: "Company Matches", icon: "company" },
];

function Sidebar({ currentPage, setCurrentPage, mobileOpen = false, onCloseMobile, completionPercentage = null }) {
  const hasCompletion = Number.isFinite(completionPercentage);
  const clampedCompletion = hasCompletion ? Math.max(0, Math.min(100, Math.round(completionPercentage))) : null;

  return (
    <aside id="primary-sidebar" className={`sidebar${mobileOpen ? " is-mobile-open" : ""}`}>
      <div className="sidebar-glass">
        <div className="sidebar-brand">
          <Logo variant="sidebar" size={34} />
          <button
            type="button"
            className="sidebar-mobile-close"
            aria-label="Close navigation menu"
            onClick={onCloseMobile}
          >
            ×
          </button>
        </div>

        <nav className="sidebar-menu" aria-label="Primary navigation">
          {menuItems.map((item) => (
            <a
              href={appHrefForPage(item.page)}
              key={item.page}
              className={currentPage === item.page ? "active" : ""}
              aria-current={currentPage === item.page ? "page" : undefined}
              onClick={(event) => {
                handleAppLinkClick(event, item.page, setCurrentPage);
                onCloseMobile?.();
              }}
            >
              <IconMark name={item.icon} className="sidebar-icon" />
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="sidebar-completeness-box" aria-label="Profile completeness summary">
          <div className="sidebar-completeness-row">
            <span>Profile complete</span>
            <strong>{clampedCompletion === null ? "—" : `${clampedCompletion}%`}</strong>
          </div>
          <div
            className="sidebar-completeness-track"
            role="progressbar"
            aria-label="Profile completeness"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={clampedCompletion ?? 0}
          >
            <span style={{ width: `${clampedCompletion ?? 0}%` }} />
          </div>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;

