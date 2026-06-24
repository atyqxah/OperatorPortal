import { Prisma, PrismaClient } from '@prisma/client';

declare global {
  var prisma: PrismaClient | undefined;
}

const db = globalThis.prisma || new PrismaClient();
if (process.env.ENV_TYPE !== 'production') globalThis.prisma = db;

function prismaByCompany(company_id: string) {
  if (company_id === null) {
    throw new Error('Invalid access: company_id cannot be null');
  } else {
    return db.$extends(forCompany(company_id));
  }
}

function bypassRLS() {
  return Prisma.defineExtension(client =>
    client.$extends({
      query: {
        $allModels: {
          async $allOperations({ args, query }) {
            const [, result] = await client.$transaction([
              client.$executeRaw`SELECT set_config('app.bypass_rls', 'on', TRUE)`,
              query(args),
            ]);
            return result;
          },
        },
      },
    })
  );
}

function forCompany(companyId: string) {
  return Prisma.defineExtension(client =>
    client.$extends({
      query: {
        $allModels: {
          async $allOperations({ args, query }) {
            const [, result] = await client.$transaction([
              client.$executeRaw`SELECT set_config('app.current_company_id', ${companyId}, TRUE)`,
              query(args),
            ]);
            return result;
          },
        },
      },
    })
  );
}

async function getUserDetailsByEmail(email: string) {
  if (!email) {
    throw new Error('Missing credentials');
  } else {
    const trimmedEmail = email.trim();
    return trimmedEmail;
  }
}

// PM2 uses the SIGINT signal to stop processes
process.on('SIGINT', async () => {
  if (db) {
    await db?.$disconnect();
    console.info('Prisma disconnected');
  }
  process.exit(0);
});

export { db, prismaByCompany, bypassRLS, getUserDetailsByEmail };
