import { NextResponse } from "next/server";
import { createSupabaseServerClient, createSupabaseTokenClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/auth/session";
import { printedCheckInSchema } from "@/modules/attendance/printed-qr";
import { attendanceOrigin, commitAttendance } from "@/modules/attendance/service";

function respond(data: object, status: number) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return respond({ status: "offline" }, 503);
  }
  const origin = attendanceOrigin();
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (authorization && !token) return respond({ status: "sign_in_required" }, 401);
  if (!token && (!origin || request.headers.get("origin") !== origin)) {
    return respond({ status: "invalid_origin" }, 403);
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return respond({ status: "invalid_scan" }, 415);
  }
  if (Number(request.headers.get("content-length")) > 1024) {
    return respond({ status: "invalid_scan" }, 413);
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return respond({ status: "sign_in_required" }, 401);

  const reader = request.body?.getReader();
  if (!reader) return respond({ status: "invalid_scan" }, 400);
  const bytes = new Uint8Array(1024);
  let length = 0;
  let payload: unknown;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.length > bytes.length) {
        await reader.cancel();
        return respond({ status: "invalid_scan" }, 413);
      }
      bytes.set(value, length);
      length += value.length;
    }
    payload = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)));
  } catch {
    return respond({ status: "invalid_scan" }, 400);
  } finally {
    reader.releaseLock();
  }
  const input = printedCheckInSchema.safeParse(payload);
  if (!input.success) return respond({ status: "invalid_scan" }, 400);

  const result = await commitAttendance({ actorId: user.id, source: "printed_qr", ...input.data });
  if (!result) return respond({ status: "offline" }, 503);
  switch (result.status) {
    case "recorded": {
      const readClient = token ? createSupabaseTokenClient(token) : supabase;
      const { data } = await readClient.from("attendance_logs")
        .select("members!attendance_logs_member_id_fkey!inner(full_name,user_id),gyms!attendance_logs_gym_id_fkey(name)")
        .eq("id", result.attendanceId).eq("members.user_id", user.id).maybeSingle();
      const member = Array.isArray(data?.members) ? data.members[0] : data?.members;
      const gym = Array.isArray(data?.gyms) ? data.gyms[0] : data?.gyms;
      return respond({ ...result, memberName: member?.full_name, gymName: gym?.name }, 201);
    }
    case "already_checked_in": return respond(result, 200);
    case "rate_limited": return NextResponse.json(result, {
      status: 429, headers: { "Cache-Control": "private, no-store", "Retry-After": "60" },
    });
    case "request_conflict": return respond(result, 409);
    case "qr_inactive": return respond(result, 410);
    default: return respond(result, 403);
  }
}
