FROM eclipse-temurin:26-jre-jammy@sha256:788e9c50c5946c0701c12d9e87a6c1399060b35f6d7bb574b529a0c5fb19002a AS runtime-base
# Keep the reusable runtime aligned with the VM delivery image's security fixes.
RUN apt-get update -o Acquire::Retries=0 \
    && apt-get -o Acquire::Retries=0 install -y --no-install-recommends --only-upgrade libssl3 libbrotli1 apt libapt-pkg6.0 \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libssl3)" ge '3.0.2-0ubuntu1.30' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libbrotli1)" ge '1.0.9-2ubuntu0.1' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' apt)" ge '2.4.15ubuntu0.1' \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libapt-pkg6.0)" ge '2.4.15ubuntu0.1' \
    && rm -rf /var/lib/apt/lists/*

FROM runtime-base AS runtime
WORKDIR /app
ARG JAR_FILE
COPY --chown=10001:10001 ${JAR_FILE} /app/application.jar
USER 10001:10001
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70.0 -Djava.io.tmpdir=/tmp"
ENTRYPOINT ["java", "-jar", "/app/application.jar"]
# Package with Maven verify before building. Run with read-only root and /tmp tmpfs.
# No host port is published by this Dockerfile; deployment is intentionally separate.
