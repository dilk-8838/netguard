# NetGuard Llama 3.2 via Cloudflare Workers AI

NetGuard uses Cloudflare Workers AI for the production Llama option.

Model:

`@cf/meta/llama-3.2-3b-instruct`

Required backend environment variables:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_LLAMA_MODEL` (optional; defaults to the model above)

The API token must be created for Workers AI access and is stored only on the
backend. It must never be exposed in Vite/React/mobile environment variables.

## Daily free quota behavior

Cloudflare Workers AI currently provides a 10,000-neuron daily free allocation.
Cloudflare error code `3036` indicates the daily allocation has been exhausted.

When NetGuard receives that error it:

1. Persists the provider-disabled state in PostgreSQL.
2. Sets `disabled_until` to the next 00:00 UTC reset.
3. Stops sending further Llama requests while disabled.
4. Reports the disabled state through `GET /api/ai/providers`.
5. Disables Llama 3.2 in desktop/mobile provider selectors.
6. Falls back the current unsaved provider selection to `None`.
7. Automatically clears the disabled state after the UTC reset.

Temporary Cloudflare capacity errors (for example error `3040`) do **not**
mark the daily quota as exhausted.

Deterministic scans continue to work regardless of AI-provider availability.
