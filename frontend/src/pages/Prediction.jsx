import { useEffect, useState } from "react";
import StudentForm from "../components/StudentForm";
import RecommendationPanel from "../components/RecommendationPanel";
import ModelExplanation from '../components/ModelExplanation';
import ExperimentalV1Prediction from "./ExperimentalV1Prediction";
import { predictPlacement } from "../services/api";
import { useStudentProfileContext } from "../hooks/useStudentProfileContext";
import { usePredictionResult } from '../hooks/usePredictionResult';

function readModeFromLocation() {
  if (typeof window === "undefined") return "primary";
  const param = new URLSearchParams(window.location.search).get("mode");
  return param === "v1" || param === "experimental-v1" ? "experimental-v1" : "primary";
}

function Prediction({ onNavigate, draft, onDraftChange }) {
  /* The shared profile supplies the prefill (App.jsx merges it into the
     draft) and the student name shown here. */
  const { profile, profileKey, loading, error: profileError } = useStudentProfileContext();
  const { result: prediction, busy: isPredicting, error, run } = usePredictionResult(profileKey, draft, predictPlacement);
  const [mode, setMode] = useState(readModeFromLocation);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const syncMode = () => setMode(readModeFromLocation());
    window.addEventListener("popstate", syncMode);
    return () => window.removeEventListener("popstate", syncMode);
  }, []);

  const selectMode = (nextMode) => {
    setMode(nextMode);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextMode === "experimental-v1") url.searchParams.set("mode", "v1");
    else url.searchParams.delete("mode");
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    if (nextUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  };

  const handleTabKeyDown = (event) => {
    const order = ["primary", "experimental-v1"];
    const currentIndex = order.indexOf(mode);
    let nextMode = null;
    if (event.key === "ArrowRight") nextMode = order[(currentIndex + 1) % order.length];
    else if (event.key === "ArrowLeft") nextMode = order[(currentIndex - 1 + order.length) % order.length];
    else if (event.key === "Home") nextMode = order[0];
    else if (event.key === "End") nextMode = order[order.length - 1];
    if (!nextMode) return;
    event.preventDefault();
    selectMode(nextMode);
    if (typeof document !== "undefined") {
      document.getElementById(`tab-${nextMode}`)?.focus();
    }
  };

  const handlePrediction = async (formData) => {
    if (!loading && !profileError) await run(formData);
  };

  return (
    <div className="prediction-page">
      {/* =========================================
          PAGE HEADER
          ========================================= */}
      <div className="page-header">
        <h1>Placement Prediction</h1>

        <p>
          {profile?.name
            ? `Prefilled from ${profile.name}'s shared Student Profile - complete any missing fields below.`
            : "Enter the student's information to estimate placement readiness."}
        </p>
      </div>

      {/* =========================================
          MODEL MODE SWITCHER
          ========================================= */}
      <div className="prediction-mode-bar">
        <div
          className="prediction-mode-tabs"
          role="tablist"
          aria-label="Placement prediction model"
        >
          <button
            id="tab-primary"
            type="button"
            role="tab"
            aria-selected={mode === "primary"}
            aria-controls="panel-primary"
            tabIndex={mode === "primary" ? 0 : -1}
            className={`prediction-mode-tab${mode === "primary" ? " is-active" : ""}`}
            onClick={() => selectMode("primary")}
            onKeyDown={handleTabKeyDown}
          >
            <span>Primary Prediction</span>
            <span className="prediction-mode-badge">Default</span>
          </button>

          <button
            id="tab-experimental-v1"
            type="button"
            role="tab"
            aria-selected={mode === "experimental-v1"}
            aria-controls="panel-experimental-v1"
            tabIndex={mode === "experimental-v1" ? 0 : -1}
            className={`prediction-mode-tab${mode === "experimental-v1" ? " is-active" : ""}`}
            onClick={() => selectMode("experimental-v1")}
            onKeyDown={handleTabKeyDown}
          >
            <span>Experimental V1</span>
            <span className="prediction-mode-badge prediction-mode-badge--experimental">
              Experimental
            </span>
          </button>
        </div>

        <p className="prediction-mode-summary">
          {mode === "primary"
            ? "Primary uses the validated placement classifier (placepro-final-v1) across all 16 inputs. Salary estimates remain separate under Salary Prediction."
            : "Experimental V1 is a separate synthetic-data pipeline using 11 supported features. Its outputs are not interchangeable with Primary Prediction."}
        </p>
      </div>

      <div
        id="panel-primary"
        role="tabpanel"
        aria-labelledby="tab-primary"
        hidden={mode !== "primary"}
      >

      {/* =========================================
          STUDENT FORM
          ========================================= */}
      <div className="prediction-card">
        <h2>Student Information</h2>

        <p className="form-description">
          Enter accurate academic, technical, and personal information.
        </p>
        {profile?.branch && draft?.branch && profile.branch !== draft.branch && (
          <p className="form-description" role="note">
            Model compatibility: your Student Profile branch ({profile.branchDisplay || profile.branch}) is mapped to {draft.branch} for prediction; your saved profile keeps your original branch.
          </p>
        )}

        {loading ? <p>Loading student profile...</p> : profileError ? (
          <p className="error-banner" role="alert">{profileError}</p>
        ) : <StudentForm
          onPredict={handlePrediction}
          isSubmitting={isPredicting}
          draft={draft}
          onDraftChange={onDraftChange}
        />}
      </div>

      {/* =========================================
          ERROR MESSAGE
          ========================================= */}
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      {/* =========================================
          LOADING STATE
          ========================================= */}
      {isPredicting && (
        <div className="prediction-result prediction-loading">
          <div
            className="spinner"
            aria-hidden="true"
          ></div>

          <p>Analyzing student profile...</p>
        </div>
      )}

      {/* =========================================
          PREDICTION RESULT
          ========================================= */}
      {prediction && !isPredicting && !loading && !profileError && (
        <>
          <div className="prediction-result">
            <div className="prediction-result-header">
              <h2>Placement Prediction</h2>
              <span className="prediction-model-badge prediction-model-badge--primary">
                Primary Model • {prediction.modelVersion || "placepro-final-v1"}
              </span>
            </div>
            <p>Based on the submitted form values. Changes to those values require a new prediction.</p>

            <div className="result-body">
              {/* STATUS */}
              <div
                className={`prediction-status ${
                  prediction.status === "LIKELY PLACED"
                    ? "status-placed"
                    : "status-risk"
                }`}
              >
                <span
                  className="status-emoji"
                  aria-hidden="true"
                >
                  {prediction.status === "LIKELY PLACED"
                    ? "OK"
                    : "RISK"}
                </span>

                {prediction.status}
              </div>

              {/* SVG ARC PROBABILITY METER */}
              <div className="meridian-arc-wrap" aria-hidden="true">
                <svg className="meridian-arc-meter" viewBox="0 0 220 124">
                  <path
                    d="M 22 108 A 88 88 0 0 1 198 108"
                    fill="none"
                    stroke="var(--track)"
                    strokeWidth="14"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 22 108 A 88 88 0 0 1 198 108"
                    fill="none"
                    stroke={prediction.status === "LIKELY PLACED" ? "var(--primary)" : "var(--warning)"}
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeDasharray="276.46"
                    strokeDashoffset={276.46 * (1 - Math.max(0, Math.min(100, Number(prediction.probability) || 0)) / 100)}
                  />
                </svg>
              </div>

              {/* PROBABILITY */}
              <div className="prediction-probability">
                <div className="prediction-percentage">
                  {prediction.probability}%
                </div>

                <div className="prediction-probability-label">
                  Placement probability
                </div>
              </div>

              {/* Show confidence only when distinct from probability */}
              {prediction.confidence !== prediction.probability && (
                <div className="prediction-probability">
                  <div className="prediction-percentage">
                    {prediction.confidence}%
                  </div>

                  <div className="prediction-probability-label">
                    Model class confidence
                  </div>
                </div>
              )}

              {/* MODEL INFORMATION */}
              {prediction.modelVersion && (
                <p className="prediction-model-note">
                  Model: <strong>{prediction.modelVersion}</strong>
                </p>
              )}

              {/* EXISTING RISK RECOMMENDATIONS */}
              {prediction.probability < 50 && (
                <div className="recommendations">
                  <h3>Recommended Improvements</h3>

                  <ul>
                    <li>Improve coding skills</li>
                    <li>Complete more internships</li>
                    <li>Practice DSA and system design</li>
                    <li>Reduce backlogs</li>
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* =========================================
              PLACEPRO INSIGHTS / RECOMMENDATIONS
              ========================================= */}
          <ModelExplanation kind="placement" />
          <RecommendationPanel
            prediction={prediction}
            onNavigate={onNavigate}
          />
        </>
      )}
      </div>

      <div
        id="panel-experimental-v1"
        role="tabpanel"
        aria-labelledby="tab-experimental-v1"
        hidden={mode !== "experimental-v1"}
      >
        <ExperimentalV1Prediction embedded />
      </div>
    </div>
  );
}

export default Prediction;
