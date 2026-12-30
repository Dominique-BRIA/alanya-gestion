/** Le message que le serveur a écrit pour l'écran, sinon celui de l'erreur. */
export const erreurServeur = (e: unknown): string | undefined =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error || (e instanceof Error ? e.message : undefined);
