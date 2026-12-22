import "server-only";
import { PrismaClient } from "@prisma/client";

const store = globalThis as unknown as { prisma?: PrismaClient };

export const db = store.prisma ?? new PrismaClient({ log: ["warn", "error"] });
if (process.env.NODE_ENV !== "production") store.prisma = db;

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
export type Db = Tx | typeof db;
