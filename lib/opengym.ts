// Adresse d'openGym, l'appli d'entraînement reliée à Macrolens : elle sert au bouton
// « Entraînement » de la navigation. Tant que NEXT_PUBLIC_OPENGYM_URL n'est pas réglée
// (ou n'est pas une adresse https), le bouton reste caché.
export function openGymUrl(raw: string | undefined = process.env.NEXT_PUBLIC_OPENGYM_URL): string {
  const value = (raw || "").trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return "";
    return url.origin;
  } catch {
    return "";
  }
}

export const OPENGYM_URL = openGymUrl();
