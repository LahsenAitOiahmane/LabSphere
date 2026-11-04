FROM node:26-alpine@sha256:c6ad9e9c1d80f6eb607c26b4b0a132ff7a2344fad1c78ea3baa2a7d4c8de6d94 AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --ignore-scripts
COPY frontend/ ./
RUN npm run build

FROM nginx:stable-alpine@sha256:ed84151ed2d47ef93c0939eb9b9754c6990db6092cd2081e11988a47a83d47ea AS runtime
# Keep the pinned Nginx/Alpine line; fail if signed repositories lack fixed packages.
# These minimums address the actual full-image scan findings, not the Node builder.
RUN apk add --no-cache --upgrade \
    'brotli-libs>=1.2.1-r0' \
    'curl>=8.23.0-r0' \
    'libcurl>=8.23.0-r0' \
    'libexpat>=2.10.0-r0' \
    'libx11>=1.8.14-r0'
COPY frontend/nginx.conf /etc/nginx/nginx.conf
COPY --from=build --chown=101:101 /app/dist /usr/share/nginx/html
USER 101:101
EXPOSE 8080
ENTRYPOINT ["nginx", "-g", "daemon off;"]
