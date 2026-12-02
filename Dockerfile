# ---------- Builder ----------
FROM node:20-alpine AS builder
WORKDIR /app

RUN apk add --no-cache libc6-compat openssl

# Install dependencies first so app-code changes do not re-run npm ci.
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund

COPY . .

# Public values must be present at build time because Next inlines NEXT_PUBLIC_*.
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ARG NEXT_PUBLIC_GOOGLE_AUTH_ENABLED
ARG NEXT_PUBLIC_OPENROUTER_API_KEY

ENV NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID \
    NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=$NEXT_PUBLIC_GOOGLE_AUTH_ENABLED \
    NEXT_PUBLIC_OPENROUTER_API_KEY=$NEXT_PUBLIC_OPENROUTER_API_KEY \
    SKIP_ENV_VALIDATION=1 \
    NEXT_TELEMETRY_DISABLED=1

# Regenerate after COPY so the Linux Prisma engine replaces any committed one.
RUN npx prisma generate
# Cap the build heap: the VPS has 4 GB and a small swap, and an unbounded Next
# build once drove load average past 90 and rebooted the box.
RUN NODE_OPTIONS=--max-old-space-size=1536 npm run build

# ---------- Runtime ----------
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN apk add --no-cache libc6-compat openssl

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma-client ./prisma-client
COPY --from=builder /app/astro-data ./astro-data
COPY --from=builder /app/next.config.js ./next.config.js
COPY --from=builder /app/package.json ./package.json

EXPOSE 3000

CMD ["npm", "start"]
