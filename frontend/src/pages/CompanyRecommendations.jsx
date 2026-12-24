/**
 * Company Recommendations page (Phase 4D).
 *
 * Ranked company recommendations from the REAL FastAPI endpoint
 * (GET /api/profile/{id}/recommendations). The backend is the source of
 * truth: companies, group membership, ordering, and every score come from
 * the response. No demo companies, no frontend match/score computation.
 *
 * The student profile summary reuses the ONE shared profile from
 * StudentProfileContext (GET /api/profile/{id}); no second profile fetch and
 * no demo profile values are shown.
 */
import { useMemo, useState } from "react";
import IconMark from "../components/IconMark";
import CompanyCard from "../components/CompanyCard";
import { fetchCompanyRecommendations } from "../services/api";
import { useStudentProfileContext } from "../hooks/useStudentProfileContext";
import { useProfileResource } from '../hooks/useProfileResource';

const loadRecommendations = (id) => fetchCompanyRecommendations(id, 10);

/** Group render order (backend ranking inside each group is kept as-is). */
const RECOMMENDATION_GROUPS = [
  { key: "recommended", title: "Recommended Companies", icon: "placement" },
  { key: "eligible", title: "Eligible Companies", icon: "objective" },
  { key: "incomplete", title: "Incomplete Information", icon: "academic" },
  { key: "not_recommended", title: "Not Recommended", icon: "skills" },
];

function matchesCompanyQuery(company, normalizedQuery) {
  if (!normalizedQuery) return true;
  const haystacks = [
    company?.company_name,
    ...(Array.isArray(company?.skill_match?.required_matched) ? company.skill_match.required_matched : []),
    ...(Array.isArray(company?.skill_match?.required_missing) ? company.skill_match.required_missing : []),
    ...(Array.isArray(company?.skill_match?.preferred_missing) ? company.skill_match.preferred_missing : []),
    ...(Array.isArray(company?.reasons) ? company.reasons : []),
  ];
  return haystacks.some((value) => typeof value === "string" && value.toLowerCase().includes(normalizedQuery));
}

function sortCompanies(items, sortBy) {
  if (sortBy === "backend") return items;
  const copy = [...items];
  if (sortBy === "score") {
    return copy.sort((a, b) => (Number(b?.recommendation_score) || -1) - (Number(a?.recommendation_score) || -1));
  }
  if (sortBy === "skill") {
    return copy.sort((a, b) => (Number(b?.skill_match?.score) || -1) - (Number(a?.skill_match?.score) || -1));
  }
  if (sortBy === "name") {
    return copy.sort((a, b) => String(a?.company_name || "").localeCompare(String(b?.company_name || "")));
  }
  return copy;
}

function CompanyRecommendations() {
  /* Same canonical profile as every other page. */
  const { profile } = useStudentProfileContext();
  const [searchQuery, setSearchQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [eligibilityFilter, setEligibilityFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("backend");

  /* Recommendations: loading / success / error, SkillGapAnalysis pattern. */
  const { data, error, loading, refetch } = useProfileResource(loadRecommendations);
  const status = error ? 'error' : loading ? 'loading' : 'success';
  const hasRecommendations = RECOMMENDATION_GROUPS.some(({ key }) =>
    Array.isArray(data?.recommendations?.[key]) && data.recommendations[key].length > 0);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    return RECOMMENDATION_GROUPS.map((group) => {
      const rawItems = Array.isArray(data?.recommendations?.[group.key])
        ? data.recommendations[group.key]
        : [];
      const matching = rawItems.filter((company) => {
        if (eligibilityFilter !== "ALL" && company?.eligibility_status !== eligibilityFilter) return false;
        return matchesCompanyQuery(company, normalizedQuery);
      });
      return {
        ...group,
        totalCount: rawItems.length,
        items: sortCompanies(matching, sortBy),
      };
    });
  }, [data, eligibilityFilter, normalizedQuery, sortBy]);

  const visibleGroups = filteredGroups.filter((group) => (
    (groupFilter === "all" || groupFilter === group.key) && group.items.length > 0
  ));
  const totalMatches = visibleGroups.reduce((sum, group) => sum + group.items.length, 0);

  const summaryItems = profile
    ? [
        { label: "CGPA", value: profile.cgpa === '' ? 'Not set' : profile.cgpa },
        {
          label: "Skills",
          value: profile.skills?.length
            ? `${profile.skills.length} listed`
            : "None listed",
        },
        { label: "Projects", value: profile.projectsCount },
        { label: "Internships", value: profile.internshipsCount },
        { label: "Certifications", value: profile.certificationsCount },
        { label: "College Tier", value: profile.collegeTierDisplay || "Not set" },
      ]
    : [];

  return (
    <div className="companies-page">
      <div className="page-header">
        <h1>Company Recommendations</h1>
        <p>
          Discover companies that match your skills, academic profile, and
          career goals.
        </p>
      </div>

      {/* =========================================
          LOADING STATE
          ========================================= */}
      {status === "loading" && (
        <div className="profile-section profile-loading">
          <div className="spinner" aria-hidden="true"></div>
          <p>Loading company recommendations...</p>
        </div>
      )}

      {/* =========================================
          ERROR STATE
          ========================================= */}
      {status === "error" && (
        <div className="profile-section profile-error-state">
          <div className="error-banner" role="alert">
            {error}
          </div>
          <button type="button" className="dash-btn primary" onClick={refetch}>
            Retry
          </button>
        </div>
      )}

      {/* =========================================
          BACKEND-DERIVED RECOMMENDATIONS
          (no demo fallback: nothing renders without backend data)
          ========================================= */}
      {status === "success" && data && (
        <>
          <p className="dash-card-note">
            Company requirements are synthetic demonstration data and do not guarantee interviews or job offers.
            Missing profile details are marked <strong>INCOMPLETE / UNKNOWN</strong> rather than automatic failures.
          </p>
          {!hasRecommendations && <p className="skills-empty" role="status">
            No company recommendations are available for this profile.
          </p>}
          {summaryItems.length > 0 && (
            <section className="analysis-section">
              <h2>
                <IconMark name="profile" className="section-title-icon" />
                <span>Student Profile Summary</span>
              </h2>

              <div className="editorial-kpi-strip editorial-kpi-strip--6">
                {summaryItems.map((item) => (
                  <div key={item.label} className="editorial-kpi-cell">
                    <span className="editorial-kpi-label">{item.label}</span>
                    <strong className="editorial-kpi-value editorial-kpi-value--sm">{item.value}</strong>
                  </div>
                ))}
              </div>
            </section>
          )}

          {hasRecommendations && (
            <section className="company-controls-bar" aria-label="Filter and sort company matches">
              <div className="company-controls-row">
                <label className="company-control-field">
                  <span>Search</span>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search company or skill..."
                    aria-label="Search companies or skills"
                  />
                </label>

                <label className="company-control-field">
                  <span>Eligibility</span>
                  <select
                    value={eligibilityFilter}
                    onChange={(event) => setEligibilityFilter(event.target.value)}
                    aria-label="Filter by eligibility status"
                  >
                    <option value="ALL">All statuses</option>
                    <option value="ELIGIBLE">Eligible (PASS)</option>
                    <option value="INCOMPLETE">Incomplete (UNKNOWN)</option>
                    <option value="NOT_ELIGIBLE">Not Eligible (FAIL)</option>
                  </select>
                </label>

                <label className="company-control-field">
                  <span>Sort by</span>
                  <select
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value)}
                    aria-label="Sort company recommendations"
                  >
                    <option value="backend">Backend ranking</option>
                    <option value="score">Recommendation score</option>
                    <option value="skill">Skill match</option>
                    <option value="name">Company name (A–Z)</option>
                  </select>
                </label>
              </div>

              <div className="company-group-pills" role="group" aria-label="Filter by recommendation group">
                <button
                  type="button"
                  className={`company-group-pill${groupFilter === "all" ? " is-active" : ""}`}
                  aria-pressed={groupFilter === "all"}
                  onClick={() => setGroupFilter("all")}
                >
                  All ({filteredGroups.reduce((sum, group) => sum + group.totalCount, 0)})
                </button>
                {filteredGroups.map((group) => (
                  group.totalCount > 0 && (
                    <button
                      key={group.key}
                      type="button"
                      className={`company-group-pill${groupFilter === group.key ? " is-active" : ""}`}
                      aria-pressed={groupFilter === group.key}
                      onClick={() => setGroupFilter(group.key)}
                    >
                      {group.title.replace(" Companies", "")} ({group.totalCount})
                    </button>
                  )
                ))}
              </div>
            </section>
          )}

          {hasRecommendations && totalMatches === 0 && (
            <div className="analysis-card" role="status">
              <p>No companies match the active search or filters.</p>
              <button
                type="button"
                className="dash-btn secondary"
                onClick={() => {
                  setSearchQuery("");
                  setGroupFilter("all");
                  setEligibilityFilter("ALL");
                  setSortBy("backend");
                }}
              >
                Reset filters
              </button>
            </div>
          )}

          {visibleGroups.map(({ key, title, icon, items }) => (
            <section className="analysis-section" key={key}>
              <h2>
                <IconMark name={icon} className="section-title-icon" />
                <span>{title}</span>
              </h2>

              <div className="company-comparison-list">
                {items.map((company) => (
                  <CompanyCard key={company?.company_id ?? company?.company_name} company={company} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

export default CompanyRecommendations;
