import express, { type Express } from 'express';
import { router } from './routes.ts';

const app: Express = express();

app.use(router);

app.listen(3000);
