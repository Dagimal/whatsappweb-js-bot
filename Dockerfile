# Whatsapp Web JS
FROM node:20-slim AS whatsapp-web-js

#proxy
ARG HTTP_PROXY
ARG HTTPS_PROXY
ARG NO_PROXY
ENV http_proxy=$HTTP_PROXY
ENV https_proxy=$HTTPS_PROXY
ENV no_proxy=$NO_PROXY

# Install dependencies for puppeteer (Chromium)
RUN apt-get update && apt-get install -y \
    chromium \
    libnss3 \
    libatk-bridge2.0-0 \
    libx11-xcb1 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /usr/src/app

RUN mkdir images

COPY app/package*.json ./
RUN npm install

COPY app/ .

ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

CMD ["npm", "start"]


# Screenshot Service
FROM python:3.10.19-slim AS screenshot-service

WORKDIR /app

COPY ./services/screenshot.py /app

CMD ["python3", "/app/screenshot.py"]
