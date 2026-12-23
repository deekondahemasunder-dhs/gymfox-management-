import { z } from "zod";
import { getActiveMembership, getAuthContext } from "@/lib/auth/session";
import { CHECK_IN_PATH } from "@/modules/attendance/printed-qr";
import { renderAttendancePoster } from "@/modules/attendance/poster";
import { attendanceOrigin, manageBranchQr } from "@/modules/attendance/service";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const branch = z.uuid().safeParse(params.get("branch"));
  const format = z.enum(["pdf", "png"]).safeParse(params.get("format"));
  if (!branch.success || !format.success) return new Response("Invalid poster request.", { status: 400 });

  const ctx = await getAuthContext();
  const membership = getActiveMembership(ctx, ["gym_owner", "branch_manager"]);
  if (!membership) return new Response("Branch poster unavailable.", { status: ctx ? 403 : 401 });
  const origin = attendanceOrigin();
  if (!origin) return new Response("Poster origin unavailable.", { status: 503 });

  const qr = await manageBranchQr(membership.gymId, branch.data, "read");
  if (!qr?.handle) return new Response("Branch poster unavailable.", { status: 404 });

  const link = new URL(CHECK_IN_PATH, origin);
  link.hash = qr.handle;
  const image = await renderAttendancePoster(qr, link.toString(), format.data);
  const filename = qr.branchCode.replace(/[^a-z0-9_-]/gi, "-").slice(0, 32);
  const disposition = format.data === "pdf" && params.get("print") === "1" ? "inline" : "attachment";
  return new Response(Buffer.from(image), {
    headers: {
      "Content-Type": format.data === "pdf" ? "application/pdf" : "image/png",
      "Content-Disposition": `${disposition}; filename="gymfox-${filename || "branch"}.${format.data}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
