<img src="logo.png" width="300">

# Staticman [![coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fyehudab%2Fstaticman%2Fbadges%2Fcoverage.json)](https://github.com/yehudab/staticman/actions/workflows/test.yml?query=branch%3Amaster) [![Test](https://github.com/yehudab/staticman/actions/workflows/test.yml/badge.svg?branch=master)](https://github.com/yehudab/staticman/actions/workflows/test.yml) [![JavaScript Style Guide](https://img.shields.io/badge/code_style-standard-brightgreen.svg)](https://standardjs.com)

> Static sites with superpowers

## Introduction

Staticman is a Node.js application that receives user-generated content and uploads it as data files to a GitHub and/or GitLab repository. In practice, this allows you to have dynamic content (e.g. blog post comments) as part of a fully static website, as long as your site automatically deploys on every push to GitHub and/or GitLab, as seen on [GitHub Pages](https://pages.github.com/), [GitLab Pages](https://about.gitlab.com/product/pages/), [Netlify](http://netlify.com/) and others.

It consists of a small web service that handles the `POST` requests from your forms, runs various forms of validation and manipulation defined by you and finally pushes them to your repository as data files. You can choose to enable moderation, which means files will be pushed to a separate branch and a pull request will be created for your approval, or disable it completely, meaning that files will be pushed to the main branch automatically.

You run the Staticman API on your own infrastructure, either with Node.js directly or with Docker (see [Running on Docker](docs/docker.md)).

This is a fork of [eduardoboucas/staticman](https://github.com/eduardoboucas/staticman), updated to run on the current Node.js LTS with up-to-date dependencies.

## Requirements

- [Node.js](https://nodejs.org/) 26 (the current Active LTS) and the npm that comes with it, or [Docker](https://docs.docker.com/engine/install/) with Docker Compose v2
- A [GitHub personal access token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) and/or a [GitLab access token](https://docs.gitlab.com/user/profile/personal_access_tokens/) for the account you want to run Staticman with
- An RSA private key in PEM format, used to encrypt secrets in your site config. For example: `openssl genrsa -traditional -out staticman_key 2048`

## Setting up the server on your own infrastructure

- Clone the repository and install the dependencies via npm.

  ```
  git clone https://github.com/yehudab/staticman.git
  cd staticman
  npm ci
  ```

- Create a development config file from the sample file.

  ```
  cp config.sample.json config.development.json
  ```

- Edit the newly-created config file with your GitHub and/or GitLab access token, RSA private key and the port to run the server. Every parameter can also be set with an environment variable instead (e.g. `GITHUB_TOKEN`, `RSA_PRIVATE_KEY`, `PORT`); see [`config.js`](config.js) and the [API configuration docs](https://staticman.net/docs/api).

- Start the server.

  ```
  npm start
  ```

The config file is chosen by the `NODE_ENV` environment variable: `config.<NODE_ENV>.json`, e.g. `config.production.json` in production. It's optional when every parameter you need is set through environment variables.

If you're using Docker, follow [this guide](docs/docker.md) instead: secrets go in a `.env` file (see [`.env.example`](.env.example)).

## Setting up a repository

Staticman runs as a bot using a GitHub and/or GitLab account, as opposed to accessing your account using the traditional OAuth flow. This means that you can give it access to just the repositories you're planning on using it on, instead of exposing all your repositories.

To add Staticman to a repository, you need to add the bot as a collaborator with write access to the repository and ask the bot to accept the invite by firing a `GET` request to this URL:

```
http://your-staticman-url/v2/connect/GITHUB-USERNAME/GITHUB-REPOSITORY
```

## Site configuration

Staticman will look for a config file. For the deprecated `v1` endpoints, this is a  `_config.yml` with a `staticman` property inside; for `v2` endpoints, Staticman looks for a `staticman.yml` file at the root of the repository.

For a list of available configuration parameters, see the commented [`staticman.sample.yml`](staticman.sample.yml) and the [Staticman documentation](https://staticman.net/docs).

## Development

Would you like to contribute to Staticman? That's great! Here's how:

1. Read the [contributing guidelines](CONTRIBUTING.md)
1. Pull the repository and start hacking
1. Make sure tests are passing by running `npm test` (lint, then Jest with a coverage report)
1. Send a pull request and celebrate. GitHub Actions runs the tests and builds the Docker image on every pull request

## Useful links

- [Detailed Site and API Setup Guide](https://travisdowns.github.io/blog/2020/02/05/now-with-comments.html)
- [Improving Static Comments with Jekyll & Staticman](https://mademistakes.com/mastering-jekyll/static-comments-improved/)
- [Hugo + Staticman: Nested Replies and E-mail Notifications](https://dancwilliams.com/2017/12/30/hugo-staticman-nested-replies-and-e-mail-notifications/)
- [Guide on How to Setup Staticman with Gatsby](https://github.com/jovil/gatsby-staticman-example)
