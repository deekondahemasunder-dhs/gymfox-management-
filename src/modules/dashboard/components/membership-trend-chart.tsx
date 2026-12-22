import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface TrendPoint {
  month: string;
  members: number;
}

export function MembershipTrendChart({ data }: { data: TrendPoint[] }) {
  const max = Math.max(...data.map((d) => d.members), 1);
  const min = Math.min(...data.map((d) => d.members), 0);
  const range = Math.max(max - min, 1);

  const width = 520;
  const height = 190;
  const padX = 28;
  const padY = 24;

  const points = data.map((d, idx) => {
    const x =
      padX + (idx * (width - padX * 2)) / Math.max(data.length - 1, 1);
    const y =
      height - padY - ((d.members - min) / range) * (height - padY * 2);
    return { ...d, x, y };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height - padY} L ${points[0].x.toFixed(1)} ${height - padY} Z`
      : "";

  const highlight = points[points.length - 2] ?? points[points.length - 1];

  return (
    <Card className="lg:col-span-2">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Membership Trend</CardTitle>
          <p className="text-xs text-muted-foreground">
            Active member growth over the last 6 months
          </p>
        </div>
        {highlight ? (
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-white tabular-nums">
            {highlight.members} Members
          </span>
        ) : null}
      </CardHeader>
      <CardContent>
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${width} ${height + 24}`}
            className="h-56 w-full"
            role="img"
            aria-label="Membership Trend Chart"
          >
            <defs>
              <linearGradient id="foxTrendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF6A00" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#FF6A00" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[0.25, 0.5, 0.75].map((ratio) => {
              const y = padY + ratio * (height - padY * 2);
              return (
                <line
                  key={ratio}
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="4 4"
                />
              );
            })}

            {areaPath ? <path d={areaPath} fill="url(#foxTrendGrad)" /> : null}
            {linePath ? (
              <path
                d={linePath}
                fill="none"
                stroke="#FF6A00"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {points.map((p) => (
              <g key={p.month}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={p === highlight ? 5.5 : 3.5}
                  fill={p === highlight ? "#FF6A00" : "#FFFFFF"}
                  stroke="#FF6A00"
                  strokeWidth="2.5"
                />
                <text
                  x={p.x}
                  y={height + 14}
                  textAnchor="middle"
                  className="fill-slate-500 text-[11px] font-medium"
                >
                  {p.month}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </CardContent>
    </Card>
  );
}
