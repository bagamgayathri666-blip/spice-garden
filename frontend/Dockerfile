
FROM node:24-alpine AS build

RUN apk update && apk upgrade --no-cache

WORKDIR /app

# Copy workspace files
COPY package*.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

# Install dependencies
RUN npm ci

# Copy frontend source
COPY frontend ./frontend

# Build frontend
RUN npm run build -w frontend

# Production Nginx image
FROM nginx:alpine

RUN apk update && apk upgrade --no-cache

# Copy Nginx configuration
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

# Copy frontend build files
COPY --from=build /app/frontend/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
