FROM oven/bun:latest

WORKDIR /usr/src/app

COPY package.json bun.lockb ./

RUN bun install

COPY . .

RUN bun run build

RUN useradd --create-home --shell /bin/bash appuser \
    && chown -R appuser /usr/src/app

USER appuser

EXPOSE 3000

CMD [ "bun", "start" ]
