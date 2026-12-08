FROM golang:1.27.1-alpine AS builder

WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/routine-tracker ./cmd/routinetracker

FROM alpine:3.22

RUN apk add --no-cache ca-certificates \
    && addgroup -S app \
    && adduser -S -G app app

WORKDIR /app
COPY --from=builder /out/routine-tracker ./routine-tracker
COPY migrations ./migrations
COPY web ./web

USER app
EXPOSE 8080
ENTRYPOINT ["./routine-tracker"]
