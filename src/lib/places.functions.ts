import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type GymPlace = { id: string; name: string; address: string; lat: number | null; lng: number | null };

/** Lê o motivo do bloqueio no corpo do erro 403 do Google e traduz para o usuário. */
async function describe403(res: Response): Promise<string> {
  let details: Array<{ reason?: string }> = [];
  try {
    details = (await res.json())?.error?.details ?? [];
  } catch {
    /* corpo não-JSON: mantém a mensagem genérica */
  }
  const reason = details.find((d) => d.reason)?.reason;
  if (reason === "API_KEY_HTTP_REFERRER_BLOCKED") {
    return "A chave do Google Maps tem restrição de site, o que bloqueia buscas do servidor. No Google Cloud Console, defina as restrições de aplicação da chave de servidor como \"Nenhuma\" ou \"Endereços IP\".";
  }
  if (reason === "API_KEY_SERVICE_BLOCKED") {
    return "A chave do Google Maps não tem a Places API liberada. No Google Cloud Console, adicione a Places API (New) às APIs permitidas da chave.";
  }
  return "Google recusou a busca (403): a chave do Google Maps não tem permissão para esta API.";
}

async function failure(res: Response) {
  const body = await res.text().catch(() => "");
  console.error(`Google Places Error: HTTP ${res.status}`, body);
  if (res.status === 429) return "Muitas buscas seguidas. Aguarde um instante.";
  if (res.status === 403) return "Google recusou a busca (403): chave sem permissão para Places API.";
  if (res.status === 400) return "Google rejeitou os parâmetros da busca (400).";
  if (res.status === 401) return "Credenciais do Google inválidas (401).";
  return `Não foi possível buscar academias agora (HTTP ${res.status}).`;
}

/** Busca academias no Google Places, centralizada no usuário (GPS) ou numa cidade/bairro digitado. */
export const searchGymPlaces = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { query: string; lat?: number | null; lng?: number | null; area?: string | null; country?: string | null }) => {
    const query = String(d?.query ?? "").trim().slice(0, 100);
    if (query.length < 2) throw new Error("Busca muito curta");
    const lat = typeof d?.lat === "number" && Number.isFinite(d.lat) && Math.abs(d.lat) <= 90 ? d.lat : null;
    const lng = typeof d?.lng === "number" && Number.isFinite(d.lng) && Math.abs(d.lng) <= 180 ? d.lng : null;
    const area = d?.area ? String(d.area).trim().slice(0, 100) : null;
    const country = /^[a-z]{2}$/i.test(String(d?.country ?? "")) ? String(d.country).toUpperCase() : "BR";
    return { query, lat, lng, area, country };
  })
  .handler(async ({ data }) => {
    try {
      // Bindings do Worker têm prioridade; Node e injeção Nitro são fallbacks.
      // Não copie segredos para process.env/globalThis: requisições podem ser simultâneas.
      const { requestEnvironment, environmentValue } = await import("./request-environment.server");
      const env = requestEnvironment(getRequest());
      const injected = (globalThis as typeof globalThis & { __env__?: unknown }).__env__;
      const lovableKey = environmentValue("LOVABLE_API_KEY", env, {
        LOVABLE_API_KEY: process.env["LOVABLE_API_KEY"],
      }, injected);
      const mapsKey = environmentValue("GOOGLE_MAPS_API_KEY", env, {
        GOOGLE_MAPS_API_KEY: process.env["GOOGLE_MAPS_API_KEY"],
      }, injected);
      const { mapsTransport } = await import("./maps-transport.server");
      const { transport, error: configurationError } = mapsTransport(mapsKey, lovableKey);
      if (!transport) {
        const missing = [
          ...(mapsKey?.startsWith("lovc_") && !lovableKey ? ["LOVABLE_API_KEY"] : []),
          ...(!mapsKey ? ["GOOGLE_MAPS_API_KEY"] : []),
        ];
        // Apenas nomes, nunca valores de credenciais ou tokens do usuário.
        console.error("Google Places Error:", { code: "MISSING_CONNECTOR_CREDENTIALS", missing });
        return {
          places: [] as GymPlace[],
          error: configurationError,
        };
      }

      let { lat, lng } = data;

      // Fallback: sem GPS, centraliza pela cidade/bairro informado (Geocoding).
      if ((lat === null || lng === null) && data.area) {
        const geocodingUrl = new URL(transport.geocodingUrl);
        geocodingUrl.searchParams.set("address", data.area);
        geocodingUrl.searchParams.set("region", data.country.toLowerCase());
        geocodingUrl.searchParams.set("components", `country:${data.country}`);
        geocodingUrl.searchParams.set("language", "pt-BR");
        if (transport.geocodingKey) geocodingUrl.searchParams.set("key", transport.geocodingKey);
        const g = await fetch(
          geocodingUrl,
          { headers: transport.headers },
        );
        if (!g.ok) {
          const error = g.status === 403 ? await describe403(g) : await failure(g);
          return { places: [] as GymPlace[], error };
        }
        const gj = (await g.json()) as { results?: { geometry: { location: { lat: number; lng: number } } }[] };
        const loc = gj.results?.[0]?.geometry.location;
        if (loc) ({ lat, lng } = loc);
      }

      // Busca livre (sem trava de categoria): local priorizado pela posição + filiais no país.
      const search = async (textQuery: string, biased: boolean) => {
        const body: Record<string, unknown> = { textQuery, regionCode: data.country, languageCode: "pt-BR", pageSize: 10 };
        if (biased && lat !== null && lng !== null) {
          body.locationBias = { circle: { center: { latitude: lat, longitude: lng }, radius: 50000 } };
        }
        const res = await fetch(transport.placesUrl, {
          method: "POST",
          headers: {
            ...transport.headers,
            "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(res.status === 403 ? await describe403(res) : await failure(res));
        const json = (await res.json()) as {
          places?: { id: string; displayName?: { text: string }; formattedAddress?: string; location?: { latitude: number; longitude: number } }[];
        };
        return json.places ?? [];
      };

      const hasBjj = /jiu|jitsu|bjj/i.test(data.query);
      const [near, national] = await Promise.allSettled([
        search(data.query, true),
        // Termos parciais/marcas: contexto "jiu-jitsu" ajuda a achar redes (Alliance, Gracie Barra, Checkmat).
        search(hasBjj ? data.query : `${data.query} jiu-jitsu`, false),
      ]);
      if (near.status === "rejected" && national.status === "rejected") {
        return { places: [] as GymPlace[], error: (near.reason as Error).message };
      }
      const seen = new Set<string>();
      const places: GymPlace[] = [];
      for (const r of [near, national]) {
        if (r.status !== "fulfilled") continue;
        for (const p of r.value) {
          if (seen.has(p.id)) continue;
          seen.add(p.id);
          places.push({
            id: p.id,
            name: p.displayName?.text ?? "Academia",
            address: p.formattedAddress ?? "",
            lat: p.location?.latitude ?? null,
            lng: p.location?.longitude ?? null,
          });
        }
      }
      return { places: places.slice(0, 15), error: null as string | null };
    } catch (e) {
      console.error("Google Places Error:", e);
      return { places: [] as GymPlace[], error: (e as Error)?.message || "Não foi possível buscar academias agora." };
    }
  });
