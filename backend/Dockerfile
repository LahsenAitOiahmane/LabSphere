# One recipe, one image PER microservice: MODULE selects the only service compiled and shipped.
#   docker build -f backend/Dockerfile --build-arg MODULE=stock-service -t labsphere/stock-service:local .
# Tests, SpotBugs and coverage stay in CI (mvnw verify); this image build only packages.
FROM eclipse-temurin:21-jdk-jammy@sha256:e0c60c487345d1dc9d0fc7b6f0496f3cc941e5132e09296cc17a6decc71b902b AS build
# The wrapper's pinned ZIP checksum must validate the ZIP, not a tar.gz fallback.
RUN apt-get update && apt-get install -y --no-install-recommends unzip && rm -rf /var/lib/apt/lists/*
RUN useradd --create-home --uid 10001 build \
    && install -d -o 10001 -g 10001 /workspace /home/build/.m2
WORKDIR /workspace
USER 10001:10001
COPY --chown=10001:10001 pom.xml mvnw ./
COPY --chown=10001:10001 .mvn/ .mvn/
COPY --chown=10001:10001 build-config/checkstyle.xml build-config/
# Maven needs every module descriptor, but only the selected service's sources are copied:
# a change in stock-service therefore never rebuilds the other images.
COPY --chown=10001:10001 backend/api-gateway/pom.xml backend/api-gateway/
COPY --chown=10001:10001 backend/equipment-service/pom.xml backend/equipment-service/
COPY --chown=10001:10001 backend/maintenance-service/pom.xml backend/maintenance-service/
COPY --chown=10001:10001 backend/calibration-service/pom.xml backend/calibration-service/
COPY --chown=10001:10001 backend/stock-service/pom.xml backend/stock-service/
COPY --chown=10001:10001 backend/document-service/pom.xml backend/document-service/
COPY --chown=10001:10001 backend/notification-service/pom.xml backend/notification-service/
COPY --chown=10001:10001 backend/platform-security/ backend/platform-security/
ARG MODULE
COPY --chown=10001:10001 backend/${MODULE}/ backend/${MODULE}/
ENV MAVEN_OPTS="-Xmx768m"
RUN --mount=type=cache,id=labsphere-m2,target=/home/build/.m2,uid=10001,gid=10001,sharing=locked \
    bash ./mvnw -B -ntp -DskipTests -pl "backend/${MODULE}" -am package

FROM eclipse-temurin:21-jre-jammy@sha256:f04fb34e053148344e83317976114ec3f37e4b830ec8bdab5a2fe3cecd7d010b AS runtime-base
# Keep the reusable runtime aligned with the VM delivery image's security fixes.
RUN apt-get update -o Acquire::Retries=0 \
    && apt-get -o Acquire::Retries=0 install -y --no-install-recommends --only-upgrade libssl3 libbrotli1 apt libapt-pkg6.0 \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libssl3)" ge '3.0.2-0ubuntu1.30' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libbrotli1)" ge '1.0.9-2ubuntu0.1' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' apt)" ge '2.4.15ubuntu0.1' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libapt-pkg6.0)" ge '2.4.15ubuntu0.1' \
    && rm -rf /var/lib/apt/lists/*

FROM runtime-base AS runtime
ARG MODULE
LABEL org.opencontainers.image.title="labsphere-${MODULE}"
WORKDIR /app
COPY --from=build --chown=10001:10001 /workspace/backend/${MODULE}/target/${MODULE}-*.jar /app/application.jar
USER 10001:10001
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70.0 -Djava.io.tmpdir=/tmp"
ENTRYPOINT ["java", "-jar", "/app/application.jar"]
# Run with read-only root and /tmp tmpfs. No port is published by this Dockerfile.
