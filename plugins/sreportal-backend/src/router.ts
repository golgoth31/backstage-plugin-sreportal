import type { HealthStatus } from '@sreportal/plugin-sreportal-common';
import express from 'express';
import Router from 'express-promise-router';
import type { SreportalConfig } from './config';

const HEALTH_TIMEOUT_MS = 5000;

async function probeSreportal(
  baseUrl: string,
): Promise<HealthStatus['sreportal']> {
  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/health`, {
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (!res.ok) {
      return 'unavailable';
    }
    const body = (await res.json()) as { status?: unknown } | null;
    return body?.status === 'healthy' ? 'ok' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function createRouter({
  config,
}: {
  config: SreportalConfig;
}): Promise<express.Router> {
  const router = Router();

  router.get('/health', async (_req, res) => {
    const status: HealthStatus = {
      plugin: 'ok',
      sreportal: await probeSreportal(config.baseUrl),
    };
    res.json(status);
  });

  return router;
}
