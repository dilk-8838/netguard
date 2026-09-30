FROM ollama/ollama:latest

USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends nginx gettext-base \
    && rm -rf /var/lib/apt/lists/*

COPY start.sh /opt/netguard-local-ai/start.sh
COPY nginx.conf.template /opt/netguard-local-ai/nginx.conf.template
RUN chmod +x /opt/netguard-local-ai/start.sh

ENV OLLAMA_MODEL=llama3.2:3b
ENV OLLAMA_INTERNAL_HOST=127.0.0.1:11434

ENTRYPOINT ["/opt/netguard-local-ai/start.sh"]
