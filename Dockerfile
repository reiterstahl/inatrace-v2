# ---- Compilación ----
FROM node:24-alpine AS compilacion
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# ---- Servidor: nginx sin privilegios (escucha en 8080, no corre como root) ----
FROM nginxinc/nginx-unprivileged:stable-alpine
# Del usuario nginx: en modo proxy, el arranque lo reemplaza.
COPY --chown=nginx:nginx deploy/nginx/v2.conf /etc/nginx/conf.d/default.conf
COPY deploy/nginx/seguridad.conf /etc/nginx/seguridad.conf
COPY --from=compilacion /app/dist /usr/share/nginx/html/v2
COPY --chmod=755 deploy/nginx/40-config-v2.sh /docker-entrypoint.d/40-config-v2.sh
# La misma imagen sirve de proxy para convivir con la interfaz anterior, sin montar archivos:
# basta NGINX_ENVSUBST_TEMPLATE_DIR=/opt/convivencia/templates y las variables de deploy/convivencia.
COPY deploy/convivencia/nginx.conf.template /opt/convivencia/templates/default.conf.template
COPY deploy/convivencia/angular /opt/convivencia/templates/angular
COPY deploy/convivencia/qr /etc/nginx/qr
# En modo proxy, la plantilla usa NGINX_LOCAL_RESOLVERS (resolver los destinos en cada pedido).
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/salud || exit 1
