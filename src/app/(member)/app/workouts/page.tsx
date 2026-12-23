import { Suspense } from "react";
import { EmptyState, LoadingSkeleton } from "@/components/feedback/states";
import { businessDate } from "@/modules/attendance/history-filters";
import { getMemberWorkspace } from "@/modules/members/member-workspace";

async function MemberWorkoutsContent() {
  const data = await getMemberWorkspace();
  const today = data ? businessDate(data.timezone) : "";
  const result = data?.member ? await data.client.from("member_fitness_assignments")
    .select("id,end_date,workout_plans(title,goal,difficulty,schedule),diet_plans(title,calories_target)")
    .eq("gym_id", data.gym.gymId).eq("member_id", data.member.id)
    .eq("is_active", true).lte("start_date", today).order("start_date", { ascending: false }).limit(15) : null;
  const active = (result?.data ?? []).filter((item) => !item.end_date || item.end_date >= today);
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold tracking-tight">Training plans</h1>
    {!active.length ? <EmptyState title={result?.error ? "Training plans unavailable" : "No active training plans"}
      description="Plans assigned by your gym will appear here." /> : active.map((item) => {
      const workout = Array.isArray(item.workout_plans) ? item.workout_plans[0] : item.workout_plans;
      const diet = Array.isArray(item.diet_plans) ? item.diet_plans[0] : item.diet_plans;
      const splits = Array.isArray(workout?.schedule) ? workout.schedule.flatMap((entry) =>
        typeof entry?.split === "string" ? [entry.split] : []) : [];
      if (!workout && !diet) return null;
      return <section className="gf-card gf-panel space-y-3" key={item.id}>
        {workout ? <div><h2 className="font-bold">{workout.title}</h2><p className="text-sm text-muted-foreground">{workout.goal} · {workout.difficulty}</p>
          {splits.length ? <ul className="mt-2 list-inside list-disc text-sm">{splits.map((split, i) => <li key={i}>{split}</li>)}</ul> : null}</div> : null}
        {diet ? <div><h2 className="font-bold">{diet.title}</h2><p className="text-sm text-muted-foreground">{diet.calories_target} kcal target</p></div> : null}
      </section>;
    })}
  </div>;
}

export default function MemberWorkoutsPage() {
  return <Suspense fallback={<LoadingSkeleton className="h-48 w-full" />}><MemberWorkoutsContent /></Suspense>;
}
