import express, { type Express } from 'express';
import { router } from './routes.ts';
import cors from 'cors';

const app: Express = express();

app.use(cors());
app.use(express.json());
app.use(router);

app.listen(3000);
