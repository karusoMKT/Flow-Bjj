type MapsTransport = {
  placesUrl: string;
  geocodingUrl: string;
  headers: Record<string, string>;
  geocodingKey: string | null;
};

// Pure configuration only: credentials are read by the authenticated caller.
export function mapsTransport(mapsKey: string | undefined, lovableKey: string | undefined):
  { transport: MapsTransport; error: null } | { transport: null; error: string } {
  if (!mapsKey) {
    return { transport: null, error: "O acesso ao Google Maps não foi carregado. Verifique GOOGLE_MAPS_API_KEY no ambiente de publicação." };
  }
  if (mapsKey.startsWith("lovc_")) {
    if (!lovableKey) {
      return { transport: null, error: "A busca está configurada com uma credencial do Lovable. Na Vercel, configure GOOGLE_MAPS_API_KEY com a chave do Google Cloud e faça um novo deploy." };
    }
    return {
      transport: {
        placesUrl: "https://connector-gateway.lovable.dev/google_maps/places/v1/places:searchText",
        geocodingUrl: "https://connector-gateway.lovable.dev/google_maps/maps/api/geocode/json",
        headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": mapsKey },
        geocodingKey: null,
      },
      error: null,
    };
  }
  return {
    transport: {
      placesUrl: "https://places.googleapis.com/v1/places:searchText",
      geocodingUrl: "https://maps.googleapis.com/maps/api/geocode/json",
      headers: { "X-Goog-Api-Key": mapsKey },
      geocodingKey: mapsKey,
    },
    error: null,
  };
}