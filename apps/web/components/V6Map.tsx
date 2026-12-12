"use client";

const DIRECT =
  "M325 205 Q325 157 325 105 Q325 62 270 60 L150 60 Q125 60 125 45";
const DISCOVERY =
  "M325 205 Q294 205 270 205 L270 155 Q240 155 215 155 L215 105 Q185 105 155 105 L155 205 Q125 205 100 205 L100 155 L100 105 L100 60 Q110 45 125 45";

type V6MapProps = {
  discovery: boolean;
  onPlace: (id: number) => void;
  onBird: () => void;
};

function Pin({
  x,
  y,
  label,
  labelAt,
  kind,
  onClick,
}: {
  x: number;
  y: number;
  label: string;
  labelAt?: { x: number; y: number };
  kind: "discovery" | "spontaneous";
  onClick: () => void;
}) {
  return (
    <g
      className={kind === "discovery" ? "discovery-pin" : "spontaneous-pin"}
      transform={`translate(${x} ${y})`}
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick();
        }
      }}
    >
      {kind === "discovery" ? (
        <>
          <circle r="19" fill="#bbf195" stroke="#4d2d66" strokeWidth="1.5" />
          {label === "cozy café" ? (
            <path d="M-9 -7L-7 7H7L9 -7Z M9 -5Q18 -6 14 2L8 3 M-10 11H11" stroke="#4d2d66" strokeWidth="1.8" fill="none" strokeLinejoin="round" strokeLinecap="round" />
          ) : null}
          {label === "design week" ? (
            <path d="M-12 10V-10H12V10Z M-8 -5L8 5 M-8 5L8 -5" stroke="#4d2d66" strokeWidth="1.8" fill="none" strokeLinejoin="round" strokeLinecap="round" />
          ) : null}
          {label === "wat phra singh" ? (
            <path d="M-16 9H16 M-12 5L0 -18 12 5Z M-6 0H6" stroke="#4d2d66" strokeWidth="1.8" fill="none" strokeLinejoin="round" strokeLinecap="round" />
          ) : null}
          <text x="0" y="34" textAnchor="middle" fill="#4d2d66" fontSize="11" fontStyle="italic">
            {label}
          </text>
        </>
      ) : (
        <>
          <circle r="12" fill="#faf8ed" stroke="#4d2d66" />
          {label === "signmaker" ? (
            <path d="M-5 5L5 -5M-4 -4L4 4" stroke="#4d2d66" strokeWidth="1.8" />
          ) : (
            <path d="M-6 2Q-5 -6 1 -3L6 -6L4 1Q1 7 -6 2" fill="none" stroke="#4d2d66" strokeWidth="1.5" />
          )}
          <text x={labelAt?.x ?? 12} y={labelAt?.y ?? -12} fontSize="10" fill="#4d2d66">
            {label}
          </text>
        </>
      )}
    </g>
  );
}

export default function V6Map({ discovery, onPlace, onBird }: V6MapProps) {
  return (
    <svg
      className={discovery ? "v6-map is-discovery" : "v6-map"}
      viewBox="0 0 375 812"
      role="group"
      aria-label="Illustrative route, not live navigation"
    >
      <rect width="375" height="812" fill="#faf8ed" />
      <g transform="translate(0 150)">
        <path d="M45 60 L45 365 L325 365 L325 60 Z" fill="#edead9" stroke="#b9d5c9" strokeWidth="12" />
        <g stroke="#fffdf4" strokeWidth="8" fill="none">
          <path d="M45 105H325 M45 155H325 M45 205H325 M45 255H325 M45 305H325 M100 60V365 M155 60V365 M215 60V365 M270 60V365" />
        </g>
        <g fontSize="10" fill="#77766b">
          <text x="136" y="42">OLD CITY</text>
          <text x="114" y="198">Ratchadamnoen Rd.</text>
          <text x="7" y="394">Illustrative route · not live navigation</text>
        </g>
        <path
          className="comparison"
          d={DIRECT}
          fill="none"
          stroke="#a8a49d"
          strokeWidth="2.6"
          strokeDasharray="4 6"
        />
        <path
          className={discovery ? "path route-draw" : "path direct"}
          pathLength={1}
          d={discovery ? DISCOVERY : DIRECT}
          fill="none"
          stroke="#4d2d66"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g fill="#4d2d66">
          <circle cx="325" cy="205" r="9" fill="#4d2d66" />
          <circle
            cx="325"
            cy="205"
            r="16"
            fill="transparent"
            role="button"
            tabIndex={0}
            aria-label="tha phae gate"
            onClick={() => onPlace(3)}
          />
          <circle cx="125" cy="45" r="9" fill="#4d2d66" />
          <circle
            cx="125"
            cy="45"
            r="16"
            fill="transparent"
            role="button"
            tabIndex={0}
            aria-label="khao soi khun yai"
            onClick={() => onPlace(4)}
          />
        </g>
        <g fill="#4d2d66" fontSize="12" fontStyle="italic">
          <text x="265" y="228">tha phae gate</text>
          <text x="136" y="35">khao soi khun yai</text>
        </g>
        <Pin x={270} y={155} label="cozy café" kind="discovery" onClick={() => onPlace(0)} />
        <Pin x={215} y={105} label="design week" kind="discovery" onClick={() => onPlace(1)} />
        <Pin x={100} y={205} label="wat phra singh" kind="discovery" onClick={() => onPlace(2)} />
        <Pin x={155} y={205} label="signmaker" kind="spontaneous" labelAt={{ x: 12, y: -12 }} onClick={() => onPlace(6)} />
        <Pin x={100} y={105} label="birdsong" kind="spontaneous" labelAt={{ x: -40, y: -18 }} onClick={onBird} />
      </g>
    </svg>
  );
}
