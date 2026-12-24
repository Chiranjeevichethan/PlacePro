/**
 * Meridian Logo — mortarboard over three rising bars.
 * On ink/dark surfaces: white cap (#FFFFFF) + aqua bars (#59E0CF).
 * On light surfaces: ink cap (#0B1230) + growth teal bars (#0F8F7E).
 */
function LogoMark({ size = 32, onInk = false, className = "" }) {
  const capFill = onInk ? "#FFFFFF" : "#0B1230";
  const barFill = onInk ? "#59E0CF" : "#0F8F7E";

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label="PLACE PRO logo"
      focusable="false"
    >
      <polygon points="16,3 30,9 16,15 2,9" fill={capFill} />
      <path d="M7 22h4.5v8H7zM13.75 19h4.5v11h-4.5zM20.5 16H25v14h-4.5z" fill={barFill} />
    </svg>
  );
}

function IconTile({ size = 32, className = "" }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label="PLACE PRO"
      focusable="false"
    >
      <rect width="32" height="32" rx="8" fill="#0B1230" />
      <polygon points="16,5 28,10 16,15 4,10" fill="#FFFFFF" />
      <path d="M8.5 21h4v6h-4zM14 18.5h4v8.5h-4zM19.5 16h4v11h-4z" fill="#59E0CF" />
    </svg>
  );
}

function LogoWordmark({ showTag = false, tagText = "Career readiness", className = "" }) {
  return (
    <div className={`placepro-logo-text ${className}`}>
      <span className="placepro-logo-name">
        PLACE <span className="placepro-logo-name-accent">PRO</span>
      </span>
      {showTag && <span className="placepro-logo-tag">{tagText}</span>}
    </div>
  );
}

function Logo({ variant = "full", size = 32, className = "" }) {
  const onInk = variant === "sidebar" || variant === "ink";

  if (variant === "icon") {
    return <LogoMark size={size} onInk={false} className={className} />;
  }

  if (variant === "tile") {
    return <IconTile size={size} className={className} />;
  }

  if (variant === "stacked") {
    return (
      <div className={`placepro-logo placepro-logo-stacked logo-${variant} ${className}`}>
        <LogoMark size={size} onInk={onInk} className="placepro-logo-mark placepro-logo-mark-stacked" />
        <LogoWordmark showTag />
      </div>
    );
  }

  const showTag = variant === "full" || variant === "sidebar";

  return (
    <div className={`placepro-logo logo-${variant} ${className}`}>
      <LogoMark size={variant === "sidebar" ? 34 : size} onInk={onInk} className="placepro-logo-mark" />
      <LogoWordmark showTag={showTag} />
    </div>
  );
}

export default Logo;
