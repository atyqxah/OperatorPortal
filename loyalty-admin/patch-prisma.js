/**
 * This script patches Prisma Client's library.js file to handle Node.js built-in modules
 * during the build process. It replaces direct require statements with dynamic require calls
 * that won't be processed by esbuild during bundling, preventing resolution errors.
 */
const fs = require('fs');
const path = require('path');

// Path to Prisma Client library file
const libraryPath = path.resolve('./node_modules/@prisma/client/runtime/library.js');

// Check if the file exists
if (!fs.existsSync(libraryPath)) {
  console.error(`Error: Could not find Prisma Client library at ${libraryPath}`);
  console.error('Make sure you have run "yarn prisma generate" first.');
  process.exit(1);
}

try {
  // Read the file content
  let content = fs.readFileSync(libraryPath, 'utf8');

  // Array of Node.js built-in modules to patch
  const nodejsModules = [
    'os',
    'tty',
    'fs',
    'path',
    'child_process',
    'fs/promises',
    'async_hooks',
    'events',
    'util',
  ];

  // Replace each module's require statement with a dynamic require
  nodejsModules.forEach(moduleName => {
    const safeModuleName = moduleName.replace('/', '\\/');
    const regex = new RegExp(`require\\("${safeModuleName}"\\)`, 'g');
    content = content.replace(regex, `eval("require('${moduleName}')")`);
  });

  // Write the modified content back to the file
  fs.writeFileSync(libraryPath, content);

  console.log('✅ Successfully patched Prisma Client to handle Node.js built-in modules');
} catch (error) {
  console.error(`❌ Error patching Prisma Client: ${error.message}`);
  process.exit(1);
}
