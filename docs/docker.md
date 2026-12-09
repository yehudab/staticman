# Running on Docker

With Docker, it's easy to run Staticman on any environment without downloading, configuring or installing anything manually on your host other than Docker and Docker Compose.

First, you need to install [Docker](https://docs.docker.com/engine/installation/) and [Docker Compose](https://docs.docker.com/compose/install/).

## Production

In production mode, the project source is imported and dependencies are installed in the container from `package-lock.json` (`npm ci --omit=dev`).

Secrets are read from a `.env` file next to `docker-compose.yml`, which is gitignored. Copy `.env.example` to `.env`, fill it in and restrict it (`chmod 600 .env`). Wrap multi-line values such as the RSA key in double quotes.

To start the service:

```shell
docker compose up -d --build
```

The API listens on port 3000 inside the container, published on the host at `127.0.0.1:6000` only, for a reverse proxy (e.g. nginx) on the same host. Docker-published ports bypass host firewalls such as ufw, so don't publish it on all interfaces.

## Development

In development mode, the source code is mounted from the host. You can see any changes you made in the sources by simply restarting the container.

To start the service: 

```shell 
docker compose -f docker-compose.development.yml up
```

## Usage

Use your IP address or `localhost` as the Staticman API address.