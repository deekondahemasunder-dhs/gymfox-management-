import { isPreviewMode } from "@/lib/auth/preview";
import { MarketplaceDirectory } from "@/modules/marketplace/components/marketplace-directory";
import type { MarketplaceGymCard } from "@/modules/marketplace/schemas";

const PREVIEW_LISTINGS: MarketplaceGymCard[] = [
  {
    gymId: "gym-1",
    name: "IronPeak Fitness Club",
    headline: "Strength, Olympic lifting & functional conditioning studio.",
    city: "Bengaluru",
    area: "Indiranagar",
    amenities: ["24/7 Access", "Olympic Racks", "Steam & Locker", "PT Studio"],
    startingPrice: 1500,
    currency: "INR",
  },
  {
    gymId: "gym-2",
    name: "Pulse CrossFit & Strength",
    headline: "Coach-led WODs, turf sprint lanes, and recovery zone.",
    city: "Hyderabad",
    area: "Jubilee Hills",
    amenities: ["CrossFit Turf", "Ice Bath", "Nutrition Bar"],
    startingPrice: 2499,
    currency: "INR",
  },
  {
    gymId: "gym-3",
    name: "Apex Barbell Studio",
    headline: "Calibrated powerlifting plates and competition benches.",
    city: "Pune",
    area: "Koregaon Park",
    amenities: ["Competition Racks", "Posing Room", "Parking"],
    startingPrice: 1800,
    currency: "INR",
  },
];

export default function ExploreMarketplacePage() {
  return <MarketplaceDirectory gyms={isPreviewMode() ? PREVIEW_LISTINGS : []} />;
}
