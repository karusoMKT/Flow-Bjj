// Request-scoped bindings avoid copying secrets into shared mutable globals.
const requestEnvironments = new WeakMap<Request, unknown>();

export function bindRequestEnvironment(request: Request, env: unknown) {
  if (env && typeof env === "object") requestEnvironments.set(request, env);
}

export function requestEnvironment(request: Request): unknown {
  const bound = requestEnvironments.get(request);
  if (bound) return bound;
  const runtime = (request as Request & {
    runtime?: { cloudflare?: { env?: unknown } };
  }).runtime;
  return runtime?.cloudflare?.env;
}

export function environmentValue(name: string, ...sources: unknown[]): string | undefined {
  for (const source of sources) {
    if (!source || typeof source !== "object") continue;
    const value = (source as Record<string, unknown>)[name];
    if (typeof value === "string" && value.trim()) return value;
  }
  return undefined;
}