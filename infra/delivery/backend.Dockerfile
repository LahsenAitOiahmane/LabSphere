# Source builds run on the dev VM, never in a privileged PR runner.
FROM eclipse-temurin:21-jdk-jammy@sha256:e0c60c487345d1dc9d0fc7b6f0496f3cc941e5132e09296cc17a6decc71b902b AS build
# The wrapper's pinned ZIP checksum must validate the ZIP, not a tar.gz fallback.
RUN apt-get update && apt-get install -y --no-install-recommends unzip
WORKDIR /workspace
COPY pom.xml mvnw ./
COPY .mvn/ .mvn/
COPY backend/ backend/
COPY build-config/ build-config/
# PostgreSQL integration tests must execute as an ordinary user (initdb rejects root).
RUN useradd --create-home --uid 10001 build && chown -R 10001:10001 /workspace
USER 10001:10001
ENV MAVEN_OPTS="-Xmx1024m"
RUN bash ./mvnw -B -ntp clean verify

FROM eclipse-temurin:21-jre-jammy@sha256:c49679030e6d840bd2ec87f6f0fe4bef44f788db4b80128c2b09f71563aa1a7f AS runtime-base
# The pinned base predates USN-8847-1, CVE-2026-111497 and the glibc fix for
# CVE-2026-136270. Patch affected libraries;
# the per-image High/Critical gate still evaluates the complete resulting image.
# Base digest refreshed 2027-01-02 (2026-10-02 -> 2026-12-16 build); the targeted
# --only-upgrade list now also covers curl/libcurl4, openssl, dpkg, wget, tar and
# ca-certificates, whose Jammy fixes postdate even the refreshed base.
RUN apt-get update -o Acquire::Retries=0 \
    && apt-get -o Acquire::Retries=0 install -y --no-install-recommends --only-upgrade libssl3 libbrotli1 apt libapt-pkg6.0 libc6 libc-bin locales curl libcurl4 openssl dpkg wget tar ca-certificates \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libssl3)" ge '3.0.2-0ubuntu1.30' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libbrotli1)" ge '1.0.9-2ubuntu0.1' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' apt)" ge '2.4.15ubuntu0.1' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libapt-pkg6.0)" ge '2.4.15ubuntu0.1' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libc6)" ge '2.35-0ubuntu3.19' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libc-bin)" ge '2.35-0ubuntu3.19' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' locales)" ge '2.35-0ubuntu3.19' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' curl)" ge '7.81.0-1ubuntu1.33' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libcurl4)" ge '7.81.0-1ubuntu1.33' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' dpkg)" ge '1.21.1ubuntu2.7' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' wget)" ge '1.21.2-2ubuntu1.6' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' tar)" ge '1.34+dfsg-1ubuntu0.1.22.04.7' \
    && rm -rf /var/lib/apt/lists/*

FROM runtime-base AS runtime
ARG MODULE
WORKDIR /app
COPY --from=build --chown=10001:10001 /workspace/backend/${MODULE}/target/*.jar /app/application.jar
USER 10001:10001
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70.0 -Djava.io.tmpdir=/tmp" PORT=8080
ENTRYPOINT ["java", "-jar", "/app/application.jar"]
