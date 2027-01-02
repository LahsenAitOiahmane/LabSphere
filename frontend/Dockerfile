FROM node:24-alpine@sha256:44fce696f38ba8c987c4db89954051000bbd05ffd8d8659ba15ed4a8602e937f AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --ignore-scripts
COPY frontend/ ./
RUN npm run build

FROM nginx:stable-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce AS runtime
# Keep the pinned Nginx/Alpine line; fail if signed repositories lack fixed packages.
# These minimums address the actual full-image scan findings, not the Node builder.
RUN apk add --no-cache --upgrade \
    'musl>=1.2.6-r3' \
    'musl-utils>=1.2.6-r3' \
    'brotli-libs>=1.2.1-r0'     'busybox>=1.37.0-r32'     'busybox-binsh>=1.37.0-r32'     'ssl_client>=1.37.0-r32' \
    'curl>=8.23.0-r0' \
    'libcurl>=8.23.0-r0' \
    'libcrypto3>=3.5.9-r2' \
    'libssl3>=3.5.9-r2' \
    'libexpat>=2.10.0-r0' \
    'libx11>=1.8.14-r0' \
    'libxml2>=2.13.9-r5' \
    'libxslt>=1.1.43-r4'
COPY frontend/nginx.conf /etc/nginx/nginx.conf
COPY --from=build --chown=101:101 /app/dist /usr/share/nginx/html
USER 101:101
EXPOSE 8080
ENTRYPOINT ["nginx", "-g", "daemon off;"]
