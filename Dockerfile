ARG AUTHENTIK_TAG=2026.8.3
FROM ghcr.io/goauthentik/server:${AUTHENTIK_TAG}

LABEL org.opencontainers.image.source="https://github.com/mossyleaf-studio/accounts" \
      org.opencontainers.image.description="Authentik single sign-on for the mossyleaf apps"

COPY blueprints/ /blueprints/custom/
COPY templates/ /templates/
COPY branding/ /web/dist/custom/
COPY scripts/invite.py /mossyleaf/invite.py

# Authentik answers end-session with a blank 200 while any flow is unfinished; only its logout iframes need that.
# grep fails the build if an upgrade changes the line.
USER root
RUN f=/authentik/providers/oauth2/views/end_session.py \
    && grep -qx '        if SESSION_KEY_PLAN in request.session:' "$f" \
    && sed -i 's/^\(        if SESSION_KEY_PLAN in request.session\):$/\1 and request.headers.get("Sec-Fetch-Dest") == "iframe":/' "$f"
USER 1000
