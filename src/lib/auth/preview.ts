export function isPreviewMode(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.GYMFOX_PREVIEW_MODE === "1" &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}
