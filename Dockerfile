FROM node:24-bookworm-slim AS frontend
WORKDIR /build/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
# The full application uses one origin, with relative requests to Java.
RUN VITE_BASE_PATH=/ VITE_API_URL=/api npm run build

FROM maven:3.9-eclipse-temurin-21 AS backend
WORKDIR /build/backend
COPY backend/pom.xml ./
RUN mvn -B -ntp dependency:go-offline
COPY backend/src ./src
COPY --from=frontend /build/frontend/dist/ /build/frontend/dist/
RUN mvn -B -ntp -Pweb package

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
RUN groupadd --system continua && useradd --system --gid continua continua \
    && mkdir /app/data && chown continua:continua /app/data
COPY --from=backend --chown=continua:continua /build/backend/target/continua-api-1.0.0.jar /app/continua.jar
USER continua
ENV SERVER_ADDRESS=0.0.0.0 \
    PORT=8080 \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=65.0 -XX:+UseSerialGC"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/continua.jar"]
