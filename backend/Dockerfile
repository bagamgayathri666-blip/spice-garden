
# ==========================================
# Backend production image
# ==========================================

FROM node:24-alpine

# Update Alpine security packages
RUN apk update && apk upgrade --no-cache

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

# Copy root workspace files
COPY package*.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

# Install production dependencies
RUN npm ci --omit=dev

# Remove npm and npx from runtime image
RUN rm -rf /usr/local/lib/node_modules/npm \
    /usr/local/bin/npm \
    /usr/local/bin/npx

# Copy backend application and database files
COPY backend ./backend
COPY db ./db

# Create persistent database directory
RUN mkdir -p /app/db/data \
    && chown -R node:node /app/db

# Run as non-root user
USER node

EXPOSE 4000

# Start backend server
CMD ["node", "backend/src/index.js"]
