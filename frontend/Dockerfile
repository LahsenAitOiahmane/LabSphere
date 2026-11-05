FROM node:24-alpine@sha256:44fce696f38ba8c987c4db89954051000bbd05ffd8d8659ba15ed4a8602e937f AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --ignore-scripts
COPY frontend/ ./
RUN npm run build

FROM nginx:stable-alpine@sha256:0e52bd054126cdc040b1276c0af347aeb02a41b9cfe305d6094767ac30e97949 AS runtime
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
