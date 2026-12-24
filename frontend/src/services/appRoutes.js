export const APP_ROUTES = Object.freeze({
  dashboard: { path: "/dashboard", title: "Dashboard" },
  profile: { path: "/student-profile", title: "Student Profile" },
  prediction: { path: "/placement-prediction", title: "Placement Prediction" },
  salary: { path: "/salary-prediction", title: "Salary Prediction" },
  readiness: { path: "/career-readiness", title: "Career Readiness" },
  mocktests: { path: "/mock-tests", title: "Mock Tests" },
  companies: { path: "/company-recommendations", title: "Company Matches" },
  resume: { path: "/resume-builder", title: "Resume Builder" },
  about: { path: "/about", title: "About" },
});

export const LEGACY_ROUTE_REDIRECTS = Object.freeze({
  "/goals": "readiness",
  "/skill-gap-analysis": "readiness",
  "/performance-analysis": "readiness",
  "/experimental-v1-prediction": "prediction",
  "/notifications": "dashboard",
});

export const LEGACY_PAGE_REDIRECTS = Object.freeze({
  goals: "readiness",
  skillgap: "readiness",
  performance: "readiness",
  "experimental-v1": "prediction",
  notifications: "dashboard",
});

const PAGE_BY_PATH = new Map([
  ["/", "dashboard"],
  ["/login", "dashboard"],
  ...Object.entries(APP_ROUTES).map(([page, route]) => [route.path, page]),
]);

function normalizePathname(pathname) {
  return String(pathname || "/").replace(/\/+$/, "") || "/";
}

export function appPageFromPath(pathname) {
  return PAGE_BY_PATH.get(normalizePathname(pathname)) ?? null;
}

export function resolveAppRoute(pathname, search = "", hash = "") {
  const normalized = normalizePathname(pathname);
  const direct = PAGE_BY_PATH.get(normalized);
  if (direct) {
    return { page: direct, redirectTo: null };
  }
  if (Object.hasOwn(LEGACY_ROUTE_REDIRECTS, normalized)) {
    const page = LEGACY_ROUTE_REDIRECTS[normalized];
    const nextHash = normalized === "/goals" && hash === "#goal-management" ? "" : (hash || "");
    return { page, redirectTo: `${appPathForPage(page)}${search || ""}${nextHash}` };
  }
  return { page: "dashboard", redirectTo: appPathForPage("dashboard") };
}

export function appPathForPage(page) {
  return APP_ROUTES[page]?.path ?? APP_ROUTES.dashboard.path;
}

export function appHrefForPage(page) {
  return appPathForPage(page);
}

export function appTitleForPage(page) {
  return APP_ROUTES[page]?.title ?? APP_ROUTES.dashboard.title;
}

export function handleAppLinkClick(event, page, onNavigate) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey) return;
  event.preventDefault();
  onNavigate(page);
}

