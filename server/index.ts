import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from './app';
import { serverConfig } from './config';

const app = createApp();

if (process.env.NODE_ENV === 'production') {
  const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
  app.use(express.static(directory));
  app.get(/.*/, (_request, response) => response.sendFile(path.join(directory, 'index.html')));
}

app.listen(serverConfig.port, serverConfig.host, () => {
  console.log(`Life app running at http://${serverConfig.host}:${serverConfig.port}`);
});
