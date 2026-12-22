import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PlanSlice {
  name: string;
  percent: number;
  color: string;
}

export function PlanOverviewChart({
  totalMembers,
  slices,
}: {
  totalMembers: number;
  slices: PlanSlice[];
}) {
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  const segments = slices.reduce<
    Array<PlanSlice & { dash: number; offset: number }>
  >((acc, slice) => {
    const prevUsed = acc.reduce((sum, item) => sum + item.dash, 0);
    const dash = (slice.percent / 100) * circumference;
    acc.push({ ...slice, dash, offset: -prevUsed });
    return acc;
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Plan Overview</CardTitle>
        <p className="text-xs text-muted-foreground">
          Distribution across active plans
        </p>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
        <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
          <svg
            viewBox="0 0 150 150"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label="Plan Overview Donut Chart"
          >
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="transparent"
              stroke="#F1F5F9"
              strokeWidth="18"
            />
            {segments.map((seg) => (
              <circle
                key={seg.name}
                cx="75"
                cy="75"
                r={radius}
                fill="transparent"
                stroke={seg.color}
                strokeWidth="18"
                strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
                strokeDashoffset={seg.offset}
              />
            ))}
          </svg>
          <div className="absolute text-center">
            <p className="text-2xl font-bold tracking-tight tabular-nums">
              {totalMembers}
            </p>
            <p className="text-[11px] font-medium text-muted-foreground">
              Members
            </p>
          </div>
        </div>

        <div className="w-full space-y-2.5">
          {slices.map((slice) => (
            <div
              key={slice.name}
              className="flex items-center justify-between text-xs"
            >
              <span className="flex items-center gap-2 font-medium text-slate-700">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                {slice.name}
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {slice.percent}%
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
