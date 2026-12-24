import { useRef, useState } from "react";
import IconMark from "../components/IconMark";
import EditProfileModal from "../components/EditProfileModal";
import ResumeUploadModal from "../components/ResumeUploadModal";
import { verifyStudentProfile } from "../services/api";
import { createRetryIntent } from '../services/retryIntent';
import { useStudentProfileContext } from "../hooks/useStudentProfileContext";
import { canonicalProfileCompleteness, getVolunteerExperienceDisplay } from '../services/profileConfig';

function StudentProfile({
  editOpen = false,
  onRequestEdit,
  onCloseEdit,
  resumeOpen = false,
  onRequestResume,
  onCloseResume,
  onOpenResumeBuilder,
}) {
  const {
    profileId,
    profile,
    rawProfile,
    completion,
    profileCompleteness: contextCompleteness,
    loading,
    error,
    profileMissing,
    refetch,
    applyUpdatedProfile,
    resumeDraft,
    setPendingResumeDraft,
    clearPendingResumeDraft,
  } = useStudentProfileContext();

  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState(null);
  const verificationInFlight = useRef(false);
  const [retryIntent] = useState(createRetryIntent);

  /* Editing a profile resets the backend's `verified` flag (documented
     contract). This confirmation uses the existing POST /api/profile/verify
     endpoint so readiness, predictions and recommendations work again. */
  const handleVerify = () => {
    if (!rawProfile || verificationInFlight.current) return;
    verificationInFlight.current = true;

    setVerifying(true);
    setVerifyError(null);

    verifyStudentProfile(rawProfile, retryIntent(rawProfile))
      .then((data) => applyUpdatedProfile(data))
      .catch((err) =>
        setVerifyError(
          err?.message ?? "Unable to confirm the profile. Please try again."
        )
      )
      .finally(() => { verificationInFlight.current = false; setVerifying(false); });
  };

  /* Refetch the authoritative profile after a successful verify so the
     "Verified" badge reflects the backend's stored state. */
  const handleResumeVerified = (data) => {
    const verifiedProfileId = data?.profile?.profile_id;
    clearPendingResumeDraft();
    onCloseResume?.();
    refetch(verifiedProfileId);
  };

  const academicData = profile
    ? [
        { label: "CGPA", value: profile.cgpa || "Not set", detail: "out of 10" },
        {
          label: "College Tier",
          value: profile.collegeTierDisplay,
          detail: "Institution category",
        },
        {
          label: "Attendance",
          value: profile.attendance ? `${profile.attendance}%` : "Not set",
          detail: "Overall attendance",
        },
        {
          label: "Backlogs",
          value: profile.backlogs,
          detail: "Active backlogs",
        },
      ]
    : [];

  const volunteerDisplay = getVolunteerExperienceDisplay(rawProfile);
  const experienceData = profile
    ? [
        {
          label: "Internships",
          value: profile.internshipsCount,
          detail: "Completed internships",
        },
        {
          label: "Projects",
          value: profile.projectsCount,
          detail: "Academic & personal projects",
        },
        {
          label: "Certifications",
          value: profile.certificationsCount,
          detail: "Earned certifications",
        },
        {
          label: "Hackathons",
          value: profile.hackathonsCount,
          detail: "Hackathons participated",
        },
        {
          label: "GitHub Repositories",
          value: profile.githubRepositories || "Not set",
          detail: "Public repositories",
        },
        {
          label: "LinkedIn Connections",
          value: profile.linkedinConnections || "Not set",
          detail: "Professional network",
        },
        {
          label: "Volunteer Experience",
          value: volunteerDisplay.value,
          detail: volunteerDisplay.detail,
        },
        {
          label: "Open Source Contributions",
          value: profile.openSourceContributions || "Not set",
          detail: "Community contributions",
        },
      ]
    : [];

  const authoritativeCompleteness = contextCompleteness ?? canonicalProfileCompleteness(rawProfile);
  const completionPercentage = authoritativeCompleteness?.percentage ?? null;
  const mlMissingCount = Array.isArray(completion?.missing_fields) ? completion.missing_fields.length : null;

  const missingProfileItems = profile
    ? [
        !profile.attendance && "Attendance",
        !profile.githubRepositories && "GitHub repositories",
        !profile.linkedinConnections && "LinkedIn connections",
        volunteerDisplay.value === "Not set" && "Volunteer experience",
        !profile.openSourceContributions && "Open source contributions",
      ].filter(Boolean)
    : [];

  const selfRatings = profile
    ? [
        { label: "Coding", value: profile.codingSkills, max: 10 },
        { label: "Data structures and algorithms", value: profile.dsaScore, max: 10 },
        { label: "Aptitude", value: profile.aptitudeScore, max: 100 },
        { label: "Communication", value: profile.communicationSkills, max: 10 },
        { label: "Machine learning", value: profile.mlKnowledge, max: 10 },
        { label: "System design", value: profile.systemDesign, max: 10 },
      ]
    : [];

  return (
    <div className="profile-page meridian-profile-page">
      <div className="page-header">
        <h1>Student Profile</h1>
        <p>View student academic and professional information.</p>
      </div>

      {/* =========================================
          LOADING STATE
          ========================================= */}
      {loading && (
        <div className="profile-section profile-loading">
          <div className="spinner" aria-hidden="true"></div>
          <p>Loading student profile...</p>
        </div>
      )}

      {/* =========================================
          ERROR STATE
          ========================================= */}
      {!loading && error && (
        <div className="profile-section profile-error-state">
          <div className="error-banner" role="alert">
            {error}
          </div>
          <button
            type="button"
            className="dash-btn primary"
            onClick={() => refetch()}
          >
            Retry
          </button>
          {profileMissing && <button type="button" className="dash-btn secondary"
            onClick={onRequestResume}>Create Profile from Resume</button>}
        </div>
      )}
      {!loading && !error && !profile && <div className="profile-section">
        <h2>Create your student profile</h2>
        <p>Upload a PDF or DOCX resume, review the extraction and confirm your information.</p>
        <button type="button" className="dash-btn primary" onClick={onRequestResume}>Create Profile from Resume</button>
      </div>}

      {/* =========================================
          PROFILE (backend data only — no demo fallback)
          ========================================= */}
      {!loading && !error && profile && (
        <>
          <div className="meridian-profile-header">
            <div className="profile-intro">
              <div className="profile-avatar meridian-ink-avatar" aria-hidden="true">
                {profile.name ? profile.name.charAt(0).toUpperCase() : "?"}
              </div>

              <div className="profile-identity">
                <h2>{profile.name || "Student"}</h2>
                <p>{profile.branchDisplay} · {profile.collegeTierDisplay} college</p>
                <div className="profile-badges">
                  <span className="profile-badge">Student</span>
                  {profile.verified && (
                    <span className="profile-badge meridian-badge-verified">Verified</span>
                  )}
                </div>
              </div>
            </div>

            <div className="profile-card-actions">
              <button
                type="button"
                className="dash-btn secondary"
                onClick={onRequestResume}
                disabled={verifying}
                title="Extract a resume, review selected changes and confirm before updating this profile."
              >
                Update from Resume
              </button>

              <a
                href="/resume-builder"
                className="dash-btn secondary"
                onClick={(event) => {
                  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
                      event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  onOpenResumeBuilder?.();
                }}
              >
                Open Resume Builder
              </a>

              <button
                type="button"
                className="dash-btn primary profile-edit-btn"
                onClick={onRequestEdit}
              >
                Edit Profile
              </button>
            </div>
          </div>

          {!profile.verified && (
            <div className="info-note" role="status">
              <span>
                This profile has unverified changes. Confirm it to refresh
                readiness, predictions and recommendations.
              </span>
              <button
                type="button"
                className="dash-btn primary"
                onClick={handleVerify}
                disabled={verifying || !rawProfile}
              >
                {verifying ? "CONFIRMING..." : "Confirm Profile"}
              </button>
            </div>
          )}

          {verifyError && (
            <div className="error-banner" role="alert">
              {verifyError}
            </div>
          )}

          <div className="meridian-profile-layout">
            <div className="meridian-profile-main">
              <div className="profile-section">
                <h2>
                  <IconMark name="academic" className="section-title-icon" />
                  <span>Academics</span>
                </h2>

                <div className="meridian-academics-strip">
                  {academicData.map((item) => (
                    <div key={item.label} className="meridian-academic-cell">
                      <span>{item.label}</span>
                      {item.label === "Attendance" && item.value === "Not set" ? (
                        <button type="button" className="dashboard-action-link" onClick={onRequestEdit}>
                          Add attendance
                        </button>
                      ) : (
                        <strong>
                          {item.value}
                          {item.label === "CGPA" && profile.cgpa ? <small> / 10</small> : null}
                        </strong>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="profile-section">
                <div className="meridian-section-top">
                  <h2>
                    <IconMark name="skills" className="section-title-icon" />
                    <span>Skills and self-ratings</span>
                  </h2>
                  <span className="meridian-muted-note">Shared with both predictions</span>
                </div>

                {profile.skills.length > 0 && (
                  <div className="profile-skills-row">
                    {profile.skills.map((skill) => (
                      <span key={skill} className="skill-chip matched">
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                <div className="meridian-ratings-grid">
                  {selfRatings.map((item) => {
                    const num = Number(item.value);
                    const pct = Number.isFinite(num) && num >= 0
                      ? Math.min(100, Math.round((num / item.max) * 100))
                      : 0;
                    return (
                      <div key={item.label} className="meridian-rating-row">
                        <div className="meridian-rating-head">
                          <span>{item.label}</span>
                          <strong>
                            {item.value || "Not set"}
                            {item.value ? <small> / {item.max}</small> : null}
                          </strong>
                        </div>
                        <div className="meridian-rating-track" aria-hidden="true">
                          <span style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {Array.isArray(rawProfile?.assessment_evidence) && rawProfile.assessment_evidence.length > 0 && (
                  <div className="meridian-recorded-block" aria-label="Recorded assessments">
                    <h3>Recorded Assessments</h3>
                    <p className="form-description">
                      Assessment results are saved separately from your resume skills and self-reported scores.
                    </p>
                    <div className="profile-grid">
                      {rawProfile.assessment_evidence.map((entry) => (
                        <div className="profile-item" key={entry.assessment_id}>
                          <span>{entry.skill}</span>
                          <strong>{entry.score}% · {entry.level}</strong>
                          <small>Attempt {entry.attempt} · {entry.verified ? "Recorded assessment" : "Unverified"}</small>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="profile-section">
                <h2>
                  <IconMark name="experience" className="section-title-icon" />
                  <span>Experience and activities</span>
                </h2>

                <div className="meridian-activity-list">
                  {experienceData.map((item) => (
                    <div key={item.label} className="meridian-activity-row">
                      <div>
                        <strong>{item.label}</strong>
                        <small>{item.detail}</small>
                      </div>
                      <span className="meridian-activity-value">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <aside className="meridian-profile-aside" aria-label="Profile completeness summary">
              <div className="profile-section">
                <h2>Completeness</h2>
                <div className="meridian-completeness-value">
                  <strong>{completionPercentage === null ? (profile.verified ? "Verified" : "Pending") : `${completionPercentage}%`}</strong>
                </div>
                {completionPercentage !== null && (
                  <div className="meridian-completeness-track" role="progressbar" aria-label="Profile completeness"
                    aria-valuemin={0} aria-valuemax={100} aria-valuenow={completionPercentage}>
                    <span style={{ width: `${completionPercentage}%` }} />
                  </div>
                )}
                <p className="meridian-muted-note">
                  {profile.verified ? "Profile confirmed for predictions and recommendations." : "Confirm your profile after editing."}
                </p>
                {completion && (
                  <p className="meridian-muted-note">
                    Prediction inputs: {completion.profile_complete ? "Complete (ready for ML estimates)" : `${mlMissingCount ?? "Some"} missing`}
                  </p>
                )}
              </div>

              <div className="profile-section">
                <h2>Still missing</h2>
                {missingProfileItems.length > 0 ? (
                  <ul className="meridian-missing-list">
                    {missingProfileItems.map((label) => (
                      <li key={label}>
                        <span>{label}</span>
                        <button type="button" className="dashboard-action-link" onClick={onRequestEdit}>
                          Add
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="meridian-muted-note">All listed profile fields are populated.</p>
                )}
                <p className="meridian-muted-note">
                  Enter these once. Both predictions reuse them.
                </p>
              </div>
            </aside>
          </div>
        </>
      )}

      {editOpen && !loading && !error && profile && rawProfile && (
        <EditProfileModal
          key={profileId}
          profileId={profileId}
          profile={profile}
          backendProfile={rawProfile}
          onSaved={applyUpdatedProfile}
          onReload={() => { onCloseEdit?.(); refetch(); }}
          onClose={onCloseEdit}
        />
      )}

      {resumeOpen && !loading && (!error || profileMissing) && (
        <ResumeUploadModal
          key={profileId}
          resumeDraft={resumeDraft}
          preservedProfile={rawProfile}
          onDraftCreated={(result) => setPendingResumeDraft(result.draftProfile)}
          onVerified={handleResumeVerified}
          onClose={onCloseResume}
        />
      )}
    </div>
  );
}

export default StudentProfile;
