<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Server credentials
- Read Google Maps secrets inside the authenticated server function handler; select transport with the server-only maps-transport helper: connector tokens use gateway headers, while user-owned Google keys use direct Places/Geocoding calls without Lovable authorization, so external hosting works without exposing credentials.
- Resolve Google Maps credentials from request-scoped Worker bindings, then process/injected environment fallbacks; never copy secrets into shared globals because concurrent requests must remain isolated.

## Mobile resilience
- Persist training form data through the user-scoped draft hook after hydration and clear it only on successful publication; files and object URLs are excluded because they cannot survive reloads in localStorage.
- Mount one root lifecycle hook with dynamically imported Capacitor listeners and browser visibility fallbacks; this keeps SSR safe and resumes session checks without requiring a native shell in web deployments.
- Prepare images through the shared compression helper before Storage uploads and use the upload-protection hook for active sends; compression and navigation blocking must cover all upload entry points.
- Define viewport metadata in the TanStack root document, not a separate index.html, and apply safe-area spacing in shared CSS; this project renders its HTML through the root route.
