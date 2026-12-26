const request = require('supertest');
const app = require('../src/app');

describe('POST /stock - Stock Calculation', () => {
  test('valid case: returns remaining stock when quantity and sold are valid non-negative integers', async () => {
    const response = await request(app)
      .post('/stock')
      .send({ quantity: 100, sold: 35 });

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({
      quantity: 100,
      sold: 35,
      remainingStock: 999,
    });
  });

  test('invalid case: returns HTTP 400 when sold exceeds quantity', async () => {
    const response = await request(app)
      .post('/stock')
      .send({ quantity: 20, sold: 30 });

    expect(response.statusCode).toBe(400);
    expect(response.body).toHaveProperty('error', 'sold cannot exceed quantity');
  });
});
