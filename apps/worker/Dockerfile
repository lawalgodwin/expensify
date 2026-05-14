# Use the official Node.js image as the base image
FROM node:22-bullseye-slim AS builder

# Set the working directory inside the container
WORKDIR /usr/src/app

# Install necessary tools
RUN apt-get update \
    && apt-get install -y --no-install-recommends procps \
    && rm -rf /var/lib/apt/lists/*

# Copy package files and install dependencies
COPY package*.json ./
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY tsconfig*.json  ./
COPY nest-cli.json ./

# Enable and prepare pnpm
RUN corepack enable
RUN corepack prepare pnpm@latest --activate

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy the rest of the application files
COPY apps/worker ./apps/worker
COPY libs ./libs
RUN cd apps/worker && pnpm install
# Build each application in the monorepo
RUN pnpm run build:worker

# Production stage
FROM node:22-bullseye-slim AS prod

# Set the working directory inside the container
WORKDIR /usr/src/app

# Enable and prepare pnpm
RUN corepack enable
RUN corepack prepare pnpm@latest --activate

# Copy built files and production dependencies from the builder stage
COPY --from=builder /usr/src/app/dist ./dist
COPY --from=builder /usr/src/app/package.json ./
COPY --from=builder /usr/src/app/pnpm-lock.yaml ./

# Install production dependencies
RUN pnpm install --prod

# Expose the application port
EXPOSE 3001

# Command to run the application
CMD ["node", "dist/apps/worker/main"]
