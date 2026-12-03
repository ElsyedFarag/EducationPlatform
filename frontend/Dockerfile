FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
# Empty = same origin: nginx forwards /api to the backend, so no CORS is needed.
ENV VITE_API_URL=""
ARG VITE_TEACHER_NAME=""
ARG VITE_SUBJECT=""
ARG VITE_STAGES=""
ARG VITE_BIO=""
ARG VITE_STATS=""
ARG VITE_PHOTO_URL=""
ARG VITE_WHATSAPP=""
ARG VITE_CONTACT_EMAIL=""
ARG VITE_PUBLIC_URL=""
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
