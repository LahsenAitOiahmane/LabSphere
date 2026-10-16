FROM eclipse-temurin:25-jre-jammy@sha256:25777acfabf927084b7ef46d8bc786b6203c8c344f56541054238b8c4fe73db9
WORKDIR /app
ARG JAR_FILE
COPY --chown=10001:10001 ${JAR_FILE} /app/application.jar
USER 10001:10001
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70.0 -Djava.io.tmpdir=/tmp"
ENTRYPOINT ["java", "-jar", "/app/application.jar"]
# Package with Maven verify before building. Run with read-only root and /tmp tmpfs.
# No host port is published by this Dockerfile; deployment is intentionally separate.
