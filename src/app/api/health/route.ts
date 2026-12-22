import { NextResponse } from "next/server";
import { BRAND } from "@/config/brand";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: BRAND.name,
    company: BRAND.parentCompany,
    timestamp: new Date().toISOString(),
  });
}
