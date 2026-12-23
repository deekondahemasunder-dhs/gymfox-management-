import { notFound } from "next/navigation";
import { isPreviewMode } from "@/lib/auth/session";
import { BranchesManager } from "@/modules/branches/components/branches-manager";
import type { BranchRecord } from "@/modules/branches/schemas";

const PREVIEW_BRANCHES: BranchRecord[] = [
  {
    id: "br-1",
    name: "Indiranagar Main",
    code: "BLR-IND",
    city: "Bengaluru",
    address: "100 Feet Road, HAL 2nd Stage",
    phone: "+91 98450 11001",
    isDefault: true,
    status: "active",
    memberCount: 312,
    monthlyRevenue: 184500,
  },
  {
    id: "br-2",
    name: "Koramangala Studio",
    code: "BLR-KRM",
    city: "Bengaluru",
    address: "80 Feet Road, 4th Block",
    phone: "+91 98450 22002",
    isDefault: false,
    status: "active",
    memberCount: 175,
    monthlyRevenue: 92000,
  },
];

export default function BranchesPage() {
  if (!isPreviewMode()) notFound();
  return <BranchesManager initialBranches={PREVIEW_BRANCHES} currency="INR" />;
}
