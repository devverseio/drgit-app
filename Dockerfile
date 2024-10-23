FROM oven/bun:latest

WORKDIR /usr/src/app

COPY package.json bun.lockb ./

RUN bun install

COPY . .

RUN bun run build

ENV NODE_ENV=production

RUN useradd --create-home --shell /bin/bash appuser \
    && chown -R appuser /usr/src/app

USER appuser

EXPOSE 3000

CMD [ "bun", "start" ]
