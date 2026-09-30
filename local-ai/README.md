# NetGuard Private Local Llama Service

This container runs Ollama behind an authenticated reverse proxy.

Required environment variables:
- `OLLAMA_API_KEY`: a long random bearer token.
- `OLLAMA_MODEL`: defaults to `llama3.2:3b`.
- `PORT`: supplied by the hosting platform.

Backend configuration:
- `OLLAMA_BASE_URL=https://<private-llama-host>`
- `OLLAMA_MODEL=llama3.2:3b`
- `OLLAMA_API_KEY=<same bearer token>`

The service pulls the configured model at startup. Allocate enough RAM for the selected model. A free 512 MB service is not suitable for a 3B model.
