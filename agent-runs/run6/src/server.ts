import express from 'express';
import { prisma } from './db.ts';

const app = express();
app.use(express.json());

app.post('/orders', async (req, res) => {
  const order = await prisma.order.create({
    data: { label: req.body.label, placedAt: new Date(req.body.placedAt) },
  });
  res.status(201).json(order);
});

app.get('/orders', async (req, res) => {
  const since = new Date(String(req.query.since));
  res.json(await prisma.order.findMany({ where: { placedAt: { gte: since } }, orderBy: { id: 'asc' } }));
});

app.listen(Number(process.env.PORT ?? 3000));
