import { LoadingSkeleton } from "@/components/feedback/states";

export default function LoadingDashboard() {
  return <div className="space-y-4" role="status">
    <span className="sr-only">Loading workspace</span>
    <LoadingSkeleton className="h-10 w-48 max-w-full" />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => <LoadingSkeleton className="h-20" key={index} />)}
    </div>
    <div className="grid gap-3 lg:grid-cols-2">
      <LoadingSkeleton className="h-48" />
      <LoadingSkeleton className="h-48" />
    </div>
  </div>;
}
