// The database API has no accounts, so on a public site anyone could read,
// add or delete everyone's clothes. It's for local development only; the app
// itself keeps each visitor's closet in their own browser (lib/closetStore.ts).
export function localOnly(): Response | null {
  if (process.env.NODE_ENV !== "production") return null;
  return Response.json({ error: "Not available" }, { status: 404 });
}
