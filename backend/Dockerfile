FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package -DskipTests

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /src/target/app.jar app.jar
ENV JAVA_TOOL_OPTIONS="-Xmx256m -Xms128m"
# Empty on purpose: never ship local dev secrets. Set these in Railway.
ENV JWT_SECRET="" ADMIN_EMAIL="" ADMIN_PASSWORD=""
EXPOSE 8080
CMD ["java", "-jar", "app.jar"]
