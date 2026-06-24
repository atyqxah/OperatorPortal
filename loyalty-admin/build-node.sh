#!/bin/bash

# Generate Prisma client first
echo "Generating Prisma client..."
yarn prisma generate

# Patch Prisma client to handle Node.js built-in modules
echo "Patching Prisma client..."
node patch-prisma.js

echo "Building the application..."
NODE_ENV=production NODE_OPTIONS="--experimental-vm-modules" remix build

echo "Build completed!"
