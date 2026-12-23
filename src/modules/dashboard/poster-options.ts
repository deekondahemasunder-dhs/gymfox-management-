export const posterOptions = [
  { key: "athlete", label: "Athlete", source: "/images/premium-athlete.webp" },
  { key: "gym", label: "Gym floor", source: "/images/premium-gym.webp" },
] as const;

export const posterUploadLimit = 900_000;

export function posterObjectPath(gymId: string) {
  return `${gymId}/branding/welcome.webp`;
}
