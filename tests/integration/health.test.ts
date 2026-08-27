import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase } from '../../server/database/connection';

describe('GET /api/health', () => {
  it('reports the local service as healthy', async () => {
    const context = createDatabase(':memory:');
    const response = await request(createApp(context)).get('/api/health').expect(200);
    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.databasePath).toBe(':memory:');
    expect(response.body.data.migrationCount).toBe(2);
    context.database.close();
  });
});
