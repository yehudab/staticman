# Node.js 26 "Lithium" is the Active LTS line (until 2027-10).
FROM node:26-slim

ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app

# Install exactly the versions pinned in package-lock.json, without dev deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# Bundle app source (see .dockerignore)
COPY --chown=node:node . .

USER node
EXPOSE 3000
CMD [ "node", "index.js" ]
