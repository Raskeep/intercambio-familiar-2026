FROM node:22-alpine
WORKDIR /app
COPY server.js /app/server.js
COPY index.html /app/index.html
EXPOSE 80
CMD ["node", "server.js"]
