// Keep animated paths separate so each frame only redraws the route, not the entire street grid.
export default function LoginMap() {
  return (
    <>
      <svg
        className="login-map"
        viewBox="0 0 760 480"
        aria-hidden="true"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <defs>
          <pattern id="login-block" width="96" height="66" patternUnits="userSpaceOnUse">
            <path stroke="var(--street)" strokeWidth="4" d="M0 66V0H96V66H0" />
            <g fill="var(--buildings)">
              <rect x="7" y="7" width="20" height="19" rx="3" />
              <rect x="33" y="7" width="16" height="24" rx="3" />
              <rect x="55" y="7" width="34" height="18" rx="3" />
              <rect x="7" y="32" width="20" height="27" rx="3" />
              <rect x="33" y="37" width="31" height="22" rx="3" />
              <rect x="70" y="31" width="19" height="28" rx="3" />
            </g>
          </pattern>
          <path
            id="login-river"
            d="M-800 -190C-200 -190 -200 -34 22 -61S283 -253 485 -209S775 133 1011 38S1350 -278 2400 -262"
          />
          <path
            id="login-avenues"
            d="M-720 0H2380M-720 -264H2380M-720 198H2380M-192 -1200V1200M192 -1200V1200M480 -1200V1200M768 -1200V1200M1152 -1200V1200M-720 -66H384L480 -132H768M-138 198L0 0V-66L96 -132H192L288 -198H385L480 -132H672L768 -66H1700M192 0L268 -66M384 -66V-132H480"
          />
        </defs>
        <g transform="translate(123 404) rotate(-18)">
          <rect x="-720" y="-1200" width="3100" height="2400" fill="url(#login-block)" />
          <g fill="var(--park)">
            <rect x="-186" y="-126" width="84" height="54" rx="6" />
            <rect x="6" y="6" width="180" height="54" rx="6" />
            <rect x="102" y="-258" width="84" height="120" rx="6" />
            <rect x="390" y="-126" width="84" height="54" rx="6" />
            <rect x="486" y="72" width="84" height="54" rx="6" />
            <rect x="582" y="-390" width="180" height="54" rx="6" />
            <rect x="870" y="6" width="84" height="120" rx="6" />
            <rect x="1158" y="72" width="180" height="54" rx="6" />
          </g>
          <use href="#login-river" stroke="var(--map-land)" strokeWidth="50" />
          <use href="#login-river" stroke="var(--river)" strokeWidth="35" />
          <use href="#login-avenues" stroke="var(--map-land)" strokeWidth="20" />
          <use href="#login-avenues" stroke="var(--street)" strokeWidth="14" />
        </g>
      </svg>
      <svg
        className="login-paths"
        viewBox="0 0 760 480"
        aria-hidden="true"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <defs>
          <path id="login-primary" d="M0 0H192L268 -66H384V-132H576" />
          <path id="login-hazard" d="M66 -111.375L96 -132H192L247 -169.8125" />
        </defs>
        <g transform="translate(123 404) rotate(-18)">
          <path
            d="M0 0V-66L96 -132H192L288 -198H385L480 -132"
            stroke="var(--dim)"
            strokeWidth="6"
            strokeDasharray="10 12"
          />
          <use href="#login-hazard" stroke="var(--orange)" strokeWidth="10" />
          <use href="#login-hazard" stroke="var(--on-accent)" strokeWidth="3" strokeDasharray="1 8" />
          <use href="#login-primary" stroke="var(--card)" strokeWidth="16" />
          <use href="#login-primary" className="login-route" stroke="var(--accent)" strokeWidth="10" />
        </g>
        <g transform="translate(123 404)">
          <circle r="48" fill="var(--accent)" opacity=".15" />
          <circle r="28" fill="var(--accent)" stroke="var(--card)" strokeWidth="5" />
          <path
            d="M-13 1L12 -12L3 14L-2 4Z"
            fill="var(--on-accent)"
            stroke="var(--on-accent)"
            strokeWidth="2"
          />
        </g>
        <g transform="translate(630 100)">
          <g className="login-pin">
            <path
              d="M0 1C-4 -4 -28 -29 -28 -43A28 28 0 1 1 28 -43C28 -29 4 -4 0 1Z"
              fill="var(--ink)"
              stroke="var(--card)"
              strokeWidth="4"
            />
            <circle cy="-43" r="11" fill="var(--card)" />
          </g>
        </g>
      </svg>
    </>
  )
}
