import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/app/generated/prisma/client";

// Reuse a single PrismaClient across Next.js hot-reloads in dev so we don't
// open a new pool of DB connections on every reload (matches the adapter
// setup used in prisma/seed.ts).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// `max` caps how many connections THIS pool opens. On a single long-running
// server (VPS/pm2) a bigger pool is fine. On serverless (Vercel), many
// function instances can run concurrently, each with its own pool — a low
// cap here plus a *pooled* DATABASE_URL (Neon/Supabase's pgbouncer-style
// connection string) keeps you well under Postgres' connection limit.
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 5 });

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
