FROM eclipse-temurin:21-jre-alpine-3.24

# Alpine 3.24 보안 수정판의 하한만 검사해 이후 패치도 설치한다.
RUN apk upgrade --no-cache \
    && apk add --no-cache curl tzdata \
    && apk info -v -e 'busybox>=1.37.0-r35' 'busybox-binsh>=1.37.0-r35' 'ssl_client>=1.37.0-r35' \
        'openssl>=3.5.10-r0' 'libssl3>=3.5.10-r0' 'libcrypto3>=3.5.10-r0' \
        'libexpat>=2.11.0-r0' 'zlib>=1.4-r0' 'sqlite-libs>=3.54.1-r1' 'curl>=8.23.0-r0'
ENV TZ=Asia/Seoul

WORKDIR /app
COPY build/libs/*.jar app.jar

EXPOSE 8888

ENTRYPOINT ["java", "-Xmx256m", "-Xms128m", "-XX:+UseG1GC", "-jar", "app.jar"]
