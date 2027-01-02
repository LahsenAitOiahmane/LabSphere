FROM docker.elastic.co/logstash/logstash:9.5.9@sha256:011f81183a5b19c5a783aefd7a192f7b222625bad20e8f12b1512d2dbf8c5cf2
# PostgreSQL driver, same version as the services; the build fails on a wrong checksum.
ADD --checksum=sha256:73914527305a40cce504b0d3d90b23caf565136912d607ae8ae7c5895512332c --chown=1000:0 --chmod=0444 \
  https://repo1.maven.org/maven2/org/postgresql/postgresql/42.7.14/postgresql-42.7.14.jar \
  /usr/share/logstash/logstash-core/lib/jars/postgresql.jar
USER 1000
