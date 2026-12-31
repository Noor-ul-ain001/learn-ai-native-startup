# Not built or deployed yet: Cloudflare Containers need the paid Workers plan (step 31 NOTES).
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY model.ts place.ts server.ts fetch-model.ts ./
ENV MODEL_DIR=/app/weights HOST=0.0.0.0 PORT=8788
# The weights go into the image, so a cold start never downloads them.
RUN node fetch-model.ts
ENV OFFLINE=1
USER node
CMD ["node", "server.ts"]
