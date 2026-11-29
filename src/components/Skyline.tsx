const WINDOWS = [
  [104, 38],
  [116, 38],
  [254, 34],
  [264, 40],
  [180, 44],
  [34, 47],
];

/** Decorative city skyline at the foot of the sidebar. */
export function Skyline() {
  return (
    <svg className="ap-sky" viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true">
      <polygon
        fill="#0a2a26"
        opacity=".55"
        points="0,70 0,40 25,40 25,26 55,26 55,38 90,38 90,18 120,18 120,34 165,34 165,22 200,22 200,36 235,36 235,12 270,12 270,32 300,32 300,70"
      />
      <polygon
        fill="#06201c"
        points="0,70 0,52 30,52 30,42 60,42 60,50 100,50 100,32 135,32 135,48 175,48 175,38 210,38 210,50 250,50 250,28 285,28 285,46 300,46 300,70"
      />
      <g fill="#ffd89a" opacity=".8">
        {WINDOWS.map(([x, y]) => (
          <rect key={`${x},${y}`} x={x} y={y} width="3" height="3" />
        ))}
      </g>
    </svg>
  );
}
