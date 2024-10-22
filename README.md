# Dr. GitHub Pro

> A GitHub App built with [Probot](https://github.com/probot/probot) that Dr. GitHub Pro is an advanced tool designed to analyze and review your Pull Requests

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
docker build -t dr-github-pro .

# 2. Start container
docker run -e APP_ID=<app-id> -e PRIVATE_KEY=<pem-value> dr-github-pro
```

## Contributing

If you have suggestions for how Dr. GitHub Pro could be improved, or want to report a bug, open an issue! We'd love all and any contributions.

For more, check out the [Contributing Guide](CONTRIBUTING.md).

## License

[Creative Commons Attribution-NonCommercial 4.0 International](LICENSE) © 2024 Chinmaya Sa
