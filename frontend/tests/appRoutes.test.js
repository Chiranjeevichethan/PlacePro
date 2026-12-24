import assert from "node:assert/strict";
import test from "node:test";
import {
  APP_ROUTES,
  LEGACY_PAGE_REDIRECTS,
  LEGACY_ROUTE_REDIRECTS,
  appHrefForPage,
  appPageFromPath,
  appPathForPage,
  appTitleForPage,
  handleAppLinkClick,
  resolveAppRoute,
} from "../src/services/appRoutes.js";

test("every canonical page has a stable unique URL and document title", () => {
  const routes = Object.entries(APP_ROUTES);
  assert.equal(routes.length, 9);
  assert.equal(new Set(routes.map(([, route]) => route.path)).size, routes.length);
  for (const [page, route] of routes) {
    assert.equal(appPathForPage(page), route.path);
    assert.equal(appPageFromPath(route.path), page);
    assert.ok(route.title.trim());
    assert.equal(appTitleForPage(page), route.title);
    assert.deepEqual(resolveAppRoute(route.path), { page, redirectTo: null });
  }
  assert.equal(appHrefForPage("profile"), "/student-profile");
  assert.equal(appHrefForPage("resume"), "/resume-builder");
  assert.equal(appHrefForPage("about"), "/about");
});

test("root and login resolve to Dashboard while legacy and unknown paths are detectable", () => {
  assert.equal(appPageFromPath("/"), "dashboard");
  assert.equal(appPageFromPath("/login"), "dashboard");
  assert.equal(appPageFromPath("/student-profile/"), "profile");
  assert.equal(appPageFromPath("/resume-builder/"), "resume");
  assert.equal(appPageFromPath("/goals"), null);
  assert.equal(appPageFromPath("/not-a-placepro-route"), null);
  assert.deepEqual(resolveAppRoute("/"), { page: "dashboard", redirectTo: null });
  assert.deepEqual(resolveAppRoute("/login"), { page: "dashboard", redirectTo: null });
  assert.deepEqual(resolveAppRoute("/resume-builder"), { page: "resume", redirectTo: null });
  assert.deepEqual(resolveAppRoute("/not-a-placepro-route"), { page: "dashboard", redirectTo: "/dashboard" });
});

test("all five legacy URLs redirect without loops while preserving query params and meaningful hashes", () => {
  assert.equal(Object.keys(LEGACY_ROUTE_REDIRECTS).length, 5);
  assert.equal(Object.keys(LEGACY_PAGE_REDIRECTS).length, 5);

  assert.deepEqual(
    resolveAppRoute("/goals", "?from=notif", "#goal-management"),
    { page: "readiness", redirectTo: "/career-readiness?from=notif" },
  );
  assert.deepEqual(
    resolveAppRoute("/goals/", "?from=notif", "#roadmap"),
    { page: "readiness", redirectTo: "/career-readiness?from=notif#roadmap" },
  );
  assert.deepEqual(
    resolveAppRoute("/skill-gap-analysis", "?skill=sql", "#resources"),
    { page: "readiness", redirectTo: "/career-readiness?skill=sql#resources" },
  );
  assert.deepEqual(
    resolveAppRoute("/performance-analysis", "?range=30d", "#history"),
    { page: "readiness", redirectTo: "/career-readiness?range=30d#history" },
  );
  assert.deepEqual(
    resolveAppRoute("/experimental-v1-prediction", "?mode=v1", "#form"),
    { page: "prediction", redirectTo: "/placement-prediction?mode=v1#form" },
  );
  assert.deepEqual(
    resolveAppRoute("/notifications", "?unread=1", "#top"),
    { page: "dashboard", redirectTo: "/dashboard?unread=1#top" },
  );

  for (const legacyPath of Object.keys(LEGACY_ROUTE_REDIRECTS)) {
    const first = resolveAppRoute(legacyPath);
    const second = resolveAppRoute(first.redirectTo);
    assert.equal(second.page, first.page);
    assert.equal(second.redirectTo, null);
  }
});

test("plain primary clicks use client navigation while modified clicks keep native link behavior", () => {
  const calls = [];
  const createEvent = (overrides = {}) => ({
    defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false,
    preventDefault() { this.defaultPrevented = true; }, ...overrides,
  });
  const plain = createEvent();
  handleAppLinkClick(plain, "profile", (page) => calls.push(page));
  assert.equal(plain.defaultPrevented, true);
  assert.deepEqual(calls, ["profile"]);

  const modified = createEvent({ ctrlKey: true });
  handleAppLinkClick(modified, "readiness", (page) => calls.push(page));
  assert.equal(modified.defaultPrevented, false);
  assert.deepEqual(calls, ["profile"]);
});
