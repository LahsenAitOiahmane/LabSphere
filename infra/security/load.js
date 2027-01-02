// 50 people reading the main screens, as in the specification: p95 below 500 ms.
import { check, sleep } from 'k6';
import http from 'k6/http';

const tokens = __ENV.TOKENS.split(',');
const screens = [
  'equipments?page=1&size=20',
  'interventions?page=1&size=20',
  'calibrations?page=1&size=20',
  'stock-products?page=1&size=20',
  'documents?page=1&size=20',
  'alerts?page=1&size=20',
];

export const options = {
  stages: [
    { duration: '10s', target: 50 },
    { duration: '50s', target: 50 },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

export default function () {
  const headers = { Authorization: `Bearer ${tokens[__VU % tokens.length]}` };
  const screen = screens[Math.floor(Math.random() * screens.length)];
  const answer = http.get(`http://api-gateway:8080/api/v1/${screen}`, {
    headers,
    tags: { name: screen.split('?')[0] },
  });
  check(answer, { 'status 200': (r) => r.status === 200 });
  sleep(0.5 + Math.random());
}

export function handleSummary(data) {
  return { '/out/load.json': JSON.stringify(data) };
}
