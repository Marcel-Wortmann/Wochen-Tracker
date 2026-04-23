FROM node:22.12.0 AS frontend
WORKDIR /app
COPY ./wochen-tracker-frontend/package*.json ./
RUN npm i
COPY . .
WORKDIR /app/wochen-tracker-frontend
RUN npm install -g @angular/cli
RUN ng build -c production 
WORKDIR /app
FROM nginx:latest
RUN rm /etc/nginx/conf.d/default.conf
RUN rm /etc/nginx/nginx.conf
COPY ./wochen-tracker-frontend/nginx.conf /etc/nginx/nginx.conf
COPY ./wochen-tracker-frontend/default.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend /app/wochen-tracker-frontend/dist/wochen-tracker-frontend/browser /usr/share/nginx/html
EXPOSE 80
CMD [ "nginx", "-g", "daemon off;" ]

