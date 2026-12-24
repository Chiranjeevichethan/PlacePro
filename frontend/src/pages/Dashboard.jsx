import { useEffect, useState } from 'react';
import { usePredictionResult } from '../hooks/usePredictionResult';
import { createRetryIntent } from '../services/retryIntent';
import { saveProfilePrediction } from '../services/ownedProfiles';
import SkillChip from "../components/SkillChip";
import { buildCareerReadinessView } from '../services/careerReadiness.js';
import DashboardSalaryEstimate from '../components/DashboardSalaryEstimate';
import {
  fetchPlacementSummary,
  fetchPerformance,
  fetchCompanyRecommendations,
} from "../services/api";
import { useStudentProfileContext } from "../hooks/useStudentProfileContext";
import { useProfileResource } from '../hooks/useProfileResource';
import { requireSource } from '../services/profileState.js';
import { finiteNumberOrNull, percentOrNull } from '../services/resultDisplay.js';

async function loadDashboard(profileId) {
  const [placementSummary, performance, recommendationResult] = await Promise.all([
    fetchPlacementSummary(profileId),
    fetchPerformance(profileId),
    fetchCompanyRecommendations(profileId, 3).then(
      (recommendations) => ({ recommendations }),
      (error) => {
        if (error?.status === 401 || error?.status === 403) throw error;
        return { error: error?.message || "Company recommendations are unavailable." };
      }
    ),
  ]);
  const source = { profile_id: profileId, revision: performance.source_revision };
  requireSource(placementSummary, source);
  if (recommendationResult.recommendations) {
    requireSource(recommendationResult.recommendations, source);
  }
  return {
    profile_id: profileId,
    source_revision: performance.source_revision,
    placementSummary,
    performance,
    recommendations: recommendationResult.recommendations ?? null,
    recommendationError: recommendationResult.error ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Defensive readers (backend fields may be missing/null/empty)        */
/* ------------------------------------------------------------------ */

const pctOrNull = (value) => percentOrNull(value, 100);
const pctValue = percentOrNull;

const formatDate = (timestamp) => {
  if (typeof timestamp !== "string" || timestamp.length === 0) return "";
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
  });
};

const formatChartDateParts = (timestamp) => {
  if (typeof timestamp !== "string" || timestamp.length === 0) {
    return { dateLabel: "", timeLabel: "" };
  }
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return { dateLabel: "", timeLabel: "" };
  }
  return {
    dateLabel: date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
    }),
    timeLabel: date.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }),
  };
};

/* ------------------------------------------------------------------ */
/* Trend chart: real prediction history only. Empty -> no chart.       */
/* ------------------------------------------------------------------ */

function TrendChart({ history }) {
  const width = 560;
  const height = 168;
  const padX = 58;
  const padTop = 26;
  const padBottom = 36;

  const points = (Array.isArray(history) ? history : [])
    .map((entry, index) => {
      const parsedTime = typeof entry?.timestamp === "string" ? Date.parse(entry.timestamp) : NaN;
      const parts = formatChartDateParts(entry?.timestamp);
      return {
        index,
        ts: Number.isFinite(parsedTime) ? parsedTime : null,
        probability: pctOrNull(entry?.placement_probability),
        label: formatDate(entry?.timestamp),
        ...parts,
      };
    })
    .filter((point) => point.probability !== null)
    .sort((a, b) => (a.ts !== null && b.ts !== null ? a.ts - b.ts : a.index - b.index))
    .slice(-6);

  if (points.length === 0) {
    return (
      <p className="skills-empty dashboard-empty-state">
        Prediction trend will appear after you make predictions.
      </p>
    );
  }

  const values = points.map((p) => p.probability);
  const minV = Math.min(...values) - 5;
  const maxV = Math.max(...values) + 5;
  const span = Math.max(maxV - minV, 1);

  const x = (i) =>
    points.length === 1
      ? width / 2
      : padX + (i * (width - padX * 2)) / (points.length - 1);
  const y = (v) =>
    height - padBottom - ((v - minV) / span) * (height - padTop - padBottom);

  const linePoints = points.map((p, i) => `${x(i)},${y(p.probability)}`).join(" ");
  const areaPoints = `${padX},${height - padBottom} ${linePoints} ${
    width - padX
  },${height - padBottom}`;

  return (
    <div
      className="trend-chart-scroll"
      role="region"
      aria-label="Scrollable placement probability trend chart"
      tabIndex={0}
    >
      <svg
        className="trend-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Placement probability trend across your predictions"
      >
        <defs>
          <linearGradient id="trendArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2356a8" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="trendLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#193f80" />
            <stop offset="100%" stopColor="#2356a8" />
          </linearGradient>
        </defs>

        <line
          x1={padX}
          y1={height - padBottom}
          x2={width - padX}
          y2={height - padBottom}
          className="chart-grid-line"
        />

        {points.length > 1 && (
          <>
            <polygon points={areaPoints} fill="url(#trendArea)" />
            <polyline points={linePoints} className="chart-line" fill="none" />
          </>
        )}

        {points.map((point, i) => {
          const cx = x(i);
          const cy = y(point.probability);
          return (
            <g key={`${point.label}-${i}`}>
              <circle cx={cx} cy={cy} r="4.5" className="chart-dot" />
              <text
                x={cx}
                y={cy - 10}
                textAnchor="middle"
                className="chart-value"
              >
                {point.probability}%
              </text>
              <text
                x={cx}
                y={height - 18}
                textAnchor="middle"
                className="chart-label"
              >
                {point.dateLabel ? (
                  <>
                    <tspan x={cx} dy="0">{point.dateLabel}</tspan>
                    {point.timeLabel && (
                      <tspan x={cx} dy="12" className="chart-sublabel">
                        {point.timeLabel}
                      </tspan>
                    )}
                  </>
                ) : (
                  point.label
                )}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function timeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatEligibilityLabel(status) {
  if (status === "ELIGIBLE") return "Eligible";
  if (status === "NOT_ELIGIBLE") return "Not eligible";
  if (status === "INCOMPLETE") return "Incomplete";
  return "Status unavailable";
}

function eligibilityTagClass(status) {
  if (status === "ELIGIBLE") return "meridian-tag meridian-tag--success";
  if (status === "NOT_ELIGIBLE") return "meridian-tag meridian-tag--error";
  if (status === "INCOMPLETE") return "meridian-tag meridian-tag--warning";
  return "meridian-tag";
}

function TickRuler({ percent }) {
  const totalTicks = 32;
  const filledTicks = percent === null ? 0 : Math.round((percent / 100) * totalTicks);
  return (
    <div className="meridian-tick-ruler" aria-hidden="true">
      {Array.from({ length: totalTicks }, (_, idx) => (
        <span
          key={idx}
          className={`meridian-tick${idx < filledTicks ? " is-filled" : ""}${idx === filledTicks - 1 && filledTicks > 0 ? " is-marker" : ""}`}
        />
      ))}
    </div>
  );
}

function LoadingCard() {
  return (
    <div className="dash-card">
      <h2>Loading dashboard…</h2>
      <p className="skills-empty">
        Fetching your real profile, readiness and assessment data.
      </p>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="dash-card">
      <h2>Dashboard unavailable</h2>
      <div className="error-banner" role="alert">
        {message}
      </div>
      <button type="button" className="dash-btn secondary" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}

function Dashboard({ onNavigate }) {
  /* The canonical profile (and its id) comes from the shared context — the
     dashboard never reads the name from localStorage or from a fixed demo
     profile. */
  const { profile,profileId,profileKey,rawProfile,error: profileError,loading: profileLoading } = useStudentProfileContext();
  const [retryIntent] = useState(createRetryIntent);
  const inputs = { profileId, revision: rawProfile?.revision };
  const savedPrediction = usePredictionResult(profileKey,inputs,
    (input) => saveProfilePrediction(input.profileId,input.revision,retryIntent(input)));

  /* Data is tagged with the profile it belongs to: if the student changes
     (e.g. a resume is verified), the previous student's numbers are never
     rendered while the new ones load. */
  const { data, loading, error: pageError, refetch: handleRetry } = useProfileResource(loadDashboard);
  useEffect(() => { if (savedPrediction.result) handleRetry(); },[savedPrediction.result,handleRetry]);

  /* Fallback name only when the profile has no usable name. */
  const userName = profile?.name?.trim() || "Student";

  if (!rawProfile && !profileError && !profileLoading) return <div className="dashboard">
    <div className="dash-card"><h1>Your placement dashboard</h1>
      <p>Create your first profile to see readiness, skill gaps and recommendations here.</p>
      <p>After reviewing your profile, explore model estimates and take a practice assessment to build your performance history.</p>
      <button type="button" className="dash-btn secondary" onClick={() => onNavigate('profile')}>Explore Student Profile</button>
    </div>
  </div>;

  /* Derived states (no setState in the effect body): loading until this
     profile's own data arrives, and the profile error always wins. */
  if (loading) {
    return (
      <div className="dashboard">
        <header className="editorial-header">
          <div className="editorial-header-copy">
            <span className="editorial-eyebrow">STUDENT OVERVIEW</span>
            <h1>Welcome back, {userName}</h1>
            <p>Review your verified readiness, model estimates, and recommended next steps.</p>
          </div>
        </header>
        <LoadingCard />
      </div>
    );
  }

  if (pageError) {
    return (
      <div className="dashboard">
        <header className="editorial-header">
          <div className="editorial-header-copy">
            <span className="editorial-eyebrow">STUDENT OVERVIEW</span>
            <h1>Welcome back, {userName}</h1>
            <p>Review your verified readiness, model estimates, and recommended next steps.</p>
          </div>
        </header>
        <ErrorState message={pageError} onRetry={handleRetry} />
      </div>
    );
  }

  const readiness = data?.performance?.readiness ?? {};
  /* Live backend nests summary under `predictions` and `assessments`.
     Support both the nested shape and a flat shape defensively. */
  const rawSummary = data.performance?.summary ?? {};
  const summary = {
    ...(rawSummary.predictions ?? {}),
    ...(rawSummary.assessments ?? {}),
    ...rawSummary,
  };
  const predictionHistory = data.performance?.prediction_history ?? [];

  const profileName = userName;

  const rawProbability = finiteNumberOrNull(data.placementSummary?.placement_probability);
  const predictionProbability = rawProbability !== null && rawProbability >= 0 && rawProbability <= 1
    ? pctOrNull(rawProbability) : null;
  const predictionLabel = data.placementSummary?.prediction;
  const modelVersion = data.placementSummary?.model_version;
  const readyForPrediction = Boolean(data.placementSummary?.ready_for_prediction);

  const readinessScore = pctValue(readiness.readiness_score);
  const readinessLevel = readiness.readiness_level ?? null;
  const strengths = Array.isArray(readiness.strengths) ? readiness.strengths : [];
  const skillGaps = Array.isArray(readiness.skill_gaps) ? readiness.skill_gaps : [];

  const completionPercentage = pctValue(
    readiness.profile_completeness?.percentage
  );

  const assessmentsCount = finiteNumberOrNull(summary.assessments_count);

  const recommendedCompanies = [
    ...(Array.isArray(data.recommendations?.recommendations?.recommended)
      ? data.recommendations.recommendations.recommended
      : []),
    ...(Array.isArray(data.recommendations?.recommendations?.eligible)
      ? data.recommendations.recommendations.eligible
      : []),
  ].slice(0, 3);

  const strengthNames = strengths
    .map((entry) => entry?.skill)
    .filter((skill) => typeof skill === "string" && skill.length > 0);

  const gapEntries = skillGaps
    .map((entry) => ({
      skill: entry?.skill,
      priority: typeof entry?.priority === "string" ? entry.priority : null,
      reason: typeof entry?.reason === "string" ? entry.reason : null,
    }))
    .filter((entry) => typeof entry.skill === "string" && entry.skill.length > 0);

  const predictionDisplay = predictionLabel === "PLACED" ? "Likely placed"
    : predictionLabel === "NOT PLACED" ? "Placement risk" : "Prediction label unavailable";
  const readinessView = buildCareerReadinessView(data.performance, data.recommendations);
  const nextActions = Array.isArray(readinessView?.actions) ? readinessView.actions.slice(0, 4) : [];
  const filledSegments = readinessScore === null ? 0 : Math.max(1, Math.min(4, Math.ceil(readinessScore / 25)));
  const topCompany = recommendedCompanies[0] ?? null;
  const todayLabel = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="dashboard meridian-dashboard">
      <header className="meridian-page-header">
        <div>
          <p className="meridian-date-subtitle">{todayLabel}</p>
          <h1>{timeGreeting()}, {profileName}</h1>
        </div>
        <div className="meridian-header-actions">
          <button type="button" className="dash-btn secondary" onClick={() => onNavigate("prediction")}>
            Run prediction
          </button>
          <button type="button" className="dash-btn primary" onClick={() => onNavigate("readiness")}>
            Open career readiness
          </button>
        </div>
      </header>

      <section className="meridian-position-panel" aria-label="Placement and readiness position">
        <div className="meridian-position-prob">
          <div className="meridian-panel-top">
            <h2>Placement probability</h2>
            <span className="meridian-tag meridian-tag--neutral">Model estimate</span>
          </div>
          {predictionProbability === null ? (
            <p className="dashboard-estimate-empty">
              {readyForPrediction ? "Run a placement prediction to view a model estimate." : "Complete your profile to enable a placement estimate."}
            </p>
          ) : (
            <>
              <div className="meridian-hero-row">
                <strong className="meridian-hero-number">{predictionProbability}%</strong>
                <span className="meridian-hero-label">{predictionDisplay}</span>
              </div>
              <TickRuler percent={predictionProbability} />
              <div className="meridian-ruler-scale" aria-hidden="true">
                <span>0</span><span>50</span><span>100</span>
              </div>
            </>
          )}
          <p className="meridian-muted-note">
            A model estimate from your profile{modelVersion ? ` (${modelVersion})` : ""}. Not a measured outcome or a guaranteed offer.
          </p>
        </div>

        <div className="meridian-position-readiness">
          <div className="meridian-panel-top">
            <h2>Readiness</h2>
            <span className="meridian-tag meridian-tag--neutral">Rule-based</span>
          </div>
          <div className="meridian-kpi-row">
            <strong className="meridian-kpi-number">{readinessScore === null ? "—" : `${readinessScore}%`}</strong>
            <span className="meridian-readiness-level">{readinessLevel ?? "Unavailable"}</span>
          </div>
          <div
            className="meridian-segments"
            role="meter"
            aria-label="Rule-based readiness"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={readinessScore ?? 0}
          >
            {[0, 1, 2, 3].map((seg) => (
              <span key={seg} className={seg < filledSegments ? "is-filled" : ""} />
            ))}
          </div>
          <p className="meridian-muted-note">
            A preparation score from your verified profile. Separate from placement probability.
          </p>
          <div className="meridian-stat-rows">
            <div className="meridian-stat-row">
              <span>Profile completeness</span>
              <strong>{completionPercentage === null ? "—" : `${completionPercentage}%`}</strong>
            </div>
            <div className="meridian-stat-row">
              <span>Assessments taken</span>
              <strong>{assessmentsCount === null ? "—" : assessmentsCount}</strong>
            </div>
          </div>
        </div>
      </section>

      <div className="meridian-mid-grid">
        <section className="meridian-panel" aria-labelledby="do-next-title">
          <div className="meridian-panel-top">
            <h2 id="do-next-title">Do these next</h2>
            <button type="button" className="dashboard-action-link" onClick={() => onNavigate("readiness")}>
              All {readinessView?.actions?.length || 0} actions <span aria-hidden="true">→</span>
            </button>
          </div>
          {nextActions.length > 0 ? (
            <ol className="meridian-action-list">
              {nextActions.map((item, idx) => (
                <li key={item.id} className="meridian-action-row">
                  <span className="meridian-step-index">{idx + 1}</span>
                  <div className="meridian-action-body">
                    <div className="meridian-action-title-row">
                      <strong>{item.title}</strong>
                      {item.priority && item.priority !== "Priority unavailable" && (
                        <span className={`meridian-tag ${item.priority === "High" ? "meridian-tag--warning" : "meridian-tag--neutral"}`}>
                          {item.priority}
                        </span>
                      )}
                    </div>
                    <p>{item.description}</p>
                  </div>
                  <button
                    type="button"
                    className="dash-btn secondary meridian-row-btn"
                    onClick={() => onNavigate(item.destination === "edit-profile" ? "profile" : item.destination)}
                  >
                    {item.destination === "skillgap" ? "Resources" : item.destination === "mocktests" ? "Start a test" : "Review"}
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="skills-empty">No open actions reported for your current profile.</p>
          )}
        </section>

        <DashboardSalaryEstimate profile={profile} profileKey={profileKey}
          profileLoading={profileLoading} profileError={profileError} onNavigate={onNavigate} />
      </div>

      <section className="meridian-ruled-3col" aria-label="Readiness, history, and company summary">
        <div className="meridian-ruled-col">
          <h3>Strengths and gaps</h3>
          <div className="skill-chip-row">
            {strengthNames.slice(0, 4).map((skill) => (
              <SkillChip key={skill} skill={skill} variant="matched" />
            ))}
            {gapEntries.slice(0, 4).map((entry) => (
              <SkillChip key={entry.skill} skill={entry.skill} variant="missing" />
            ))}
            {strengthNames.length === 0 && gapEntries.length === 0 && (
              <p className="skills-empty">No skills or gaps reported yet.</p>
            )}
          </div>
          <button type="button" className="dashboard-action-link" onClick={() => onNavigate("readiness")}>
            Explore skill gaps <span aria-hidden="true">→</span>
          </button>
        </div>

        <div className="meridian-ruled-col">
          <h3>Prediction history</h3>
          {predictionHistory.length >= 2 ? (
            <TrendChart history={predictionHistory} />
          ) : predictionHistory.length === 1 ? (
            <div className="meridian-single-history">
              <div className="meridian-stat-row">
                <span>{formatDate(predictionHistory[0]?.timestamp) || "Recorded estimate"}</span>
                <strong>{pctOrNull(predictionHistory[0]?.placement_probability)}%</strong>
              </div>
              <p className="meridian-muted-note">One saved prediction. A trend line appears after the second.</p>
            </div>
          ) : (
            <p className="skills-empty">No predictions recorded yet.</p>
          )}
          <button
            type="button"
            className="dash-btn secondary"
            disabled={!readyForPrediction || savedPrediction.busy || Boolean(savedPrediction.result)}
            onClick={() => savedPrediction.run(inputs)}
          >
            {savedPrediction.busy ? "Saving prediction…" : savedPrediction.result ? "Profile prediction saved" : "Save profile prediction"}
          </button>
          {savedPrediction.error && <p className="error-banner" role="alert">{savedPrediction.error}</p>}
        </div>

        <div className="meridian-ruled-col">
          <h3>Top company match</h3>
          {data.recommendationError ? (
            <p className="skills-empty" role="status">Company recommendations are unavailable right now.</p>
          ) : topCompany ? (
            <>
              <div className="meridian-stat-row">
                <strong>{topCompany.company_name ?? "Unknown company"}</strong>
                <span className={eligibilityTagClass(topCompany.eligibility_status)}>
                  {formatEligibilityLabel(topCompany.eligibility_status)}
                </span>
              </div>
              <div className="meridian-stat-row">
                <span>Recommendation score</span>
                <strong>{pctValue(topCompany.recommendation_score) ?? "—"}%</strong>
              </div>
              <p className="meridian-muted-note">Company requirements are sample data, not real hiring criteria.</p>
            </>
          ) : (
            <p className="skills-empty">No company recommendations available yet.</p>
          )}
          <button type="button" className="dashboard-action-link" onClick={() => onNavigate("companies")}>
            Explore company matches <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
