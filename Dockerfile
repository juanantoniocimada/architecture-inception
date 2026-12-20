FROM node:22-alpine AS build

WORKDIR /app

COPY aidlc/dashboard/package.json aidlc/dashboard/package-lock.json ./aidlc/dashboard/
RUN npm ci --prefix aidlc/dashboard

COPY . .
RUN npm --prefix aidlc/dashboard run build

FROM nginx:1.27-alpine

COPY aidlc/dashboard/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/aidlc/dashboard/dist/aidlc-intents/browser /usr/share/nginx/html

EXPOSE 80
