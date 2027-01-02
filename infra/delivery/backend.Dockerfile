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

FROM eclipse-temurin:21-jre-jammy@sha256:f04fb34e053148344e83317976114ec3f37e4b830ec8bdab5a2fe3cecd7d010b AS runtime-base
# The pinned base predates USN-8847-1, CVE-2026-111497 and the glibc fix for
# CVE-2026-136270. Patch affected libraries;
# the per-image High/Critical gate still evaluates the complete resulting image.
RUN apt-get update -o Acquire::Retries=0 \
    && apt-get -o Acquire::Retries=0 install -y --no-install-recommends --only-upgrade libssl3 libbrotli1 apt libapt-pkg6.0 libc6 libc-bin locales \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libssl3)" ge '3.0.2-0ubuntu1.30' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libbrotli1)" ge '1.0.9-2ubuntu0.1' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' apt)" ge '2.4.15ubuntu0.1' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libapt-pkg6.0)" ge '2.4.15ubuntu0.1' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libc6)" ge '2.35-0ubuntu3.19' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libc-bin)" ge '2.35-0ubuntu3.19' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' locales)" ge '2.35-0ubuntu3.19' \
    && rm -rf /var/lib/apt/lists/*

FROM runtime-base AS runtime
ARG MODULE
WORKDIR /app
COPY --from=build --chown=10001:10001 /workspace/backend/${MODULE}/target/*.jar /app/application.jar
USER 10001:10001
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70.0 -Djava.io.tmpdir=/tmp" PORT=8080
ENTRYPOINT ["java", "-jar", "/app/application.jar"]
