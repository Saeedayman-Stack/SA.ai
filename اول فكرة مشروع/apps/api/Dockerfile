# بناء من مجلد apps/api: docker build -t api .
# أو من الجذر: docker build -f apps/api/Dockerfile apps/api
FROM node:20-alpine
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

COPY package.json ./
RUN pnpm install

COPY . .
RUN pnpm prisma generate
RUN pnpm build

ENV NODE_ENV=production
EXPOSE 4000
CMD ["node", "dist/index.js"]
