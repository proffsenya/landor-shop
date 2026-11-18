#!/bin/sh
set -eu

mkdir -p /etc/nginx/ssl
if [ -n "${SSL_CERTIFICATE:-}" ]; then
    printf '%s\n' "$SSL_CERTIFICATE" > /etc/nginx/ssl/fullchain.crt
    if [ -n "${SSL_INTERMEDIATE:-}" ]; then
        printf '%s\n' "$SSL_INTERMEDIATE" >> /etc/nginx/ssl/fullchain.crt
    fi
fi
if [ -n "${SSL_PRIVATE_KEY:-}" ]; then
    (umask 077 && printf '%s\n' "$SSL_PRIVATE_KEY" > /etc/nginx/ssl/private.key)
fi

nginx -t
exec node /app/container.mjs
