# dr-github

> A GitHub App built with [Probot](https://github.com/probot/probot) that Dr. GitHub is an advanced tool designed to analyze and review your Pull Requests

## Setup

```sh
# Install dependencies
npm install

# Run the bot
npm start
```

## Docker

```sh
# 1. Build container
docker build -t dr-github .

# 2. Start container
docker run -e APP_ID=<app-id> -e PRIVATE_KEY=<pem-value> dr-github
```

## Contributing

If you have suggestions for how dr-github could be improved, or want to report a bug, open an issue! We'd love all and any contributions.

For more, check out the [Contributing Guide](CONTRIBUTING.md).

## License

[ISC](LICENSE) © 2024 Chinmay Sa
