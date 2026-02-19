# Distribution Lead Service

NestJS service for atomic lead assignment using Prisma and PostgreSQL.

## Tech Stack
- NestJS
- PostgreSQL
- Prisma ORM
- Swagger (`/docs`)
- DTO validation (`class-validator`)

## Prerequisites
- Node.js 20+
- npm (or pnpm)
- Docker

## Environment
Create a `.env` file with:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dls?schema=public
PORT=3000
```

## Run Locally
1. Start PostgreSQL:
```bash
docker compose up -d db
```

2. Install dependencies:
```bash
npm install
```

3. Run Prisma migrations:
```bash
npx prisma migrate dev
```

4. Generate Prisma client:
```bash
npx prisma generate
```

5. Seed sample data:
```bash
npx prisma db seed
```

6. Start API:
```bash
npm run start:dev
```

## Useful Commands
```bash
npm test
npm run build
npm run start:prod
```

## API Documentation
- Swagger UI: `http://localhost:3000/docs`

## Lead Assignment Rules
When assigning a lead:
- Lead must exist
- Lead status must be `NEW`
- Request `type` must match lead type
- Lead must not already be assigned
- Advisor must be connected (`isConnected = true`)
- Advisor must support requested product type (`type = ANY(productTypes)`)
- Advisor must have remaining daily capacity (`todayAssignedCount < dailyQuota`)

Priority order for advisor selection:
1. Lowest `activeLeadCount`
2. Lowest `todayAssignedCount`
3. Oldest by `updatedAt`

## Concurrency / Atomicity
- Single DB transaction with `SERIALIZABLE` isolation
- Lead row lock: `SELECT ... FOR UPDATE`
- Advisor selection lock: `FOR UPDATE SKIP LOCKED`
- Advisor counters and lead status update happen in the same transaction

## Endpoint
### `POST /distribution/assign`
Assigns a `NEW` lead to the best eligible advisor.

Request body:
```json
{
  "leadId": "2e4ee916-2d24-4d85-a8f0-58ce90f4df46",
  "type": "AUTO"
}
```

Request fields:
- `leadId` (`uuid`, required): target lead id
- `type` (`AUTO | HOME | LIFE`, required): product type to assign

Success response (`200`):
```json
{
  "leadId": "2e4ee916-2d24-4d85-a8f0-58ce90f4df46",
  "advisorId": "4556ceab-8f6f-4523-8ccc-74ea598ca6ac",
  "status": "ASSIGNED"
}
```

Error responses:
- `400 Bad Request`
  - Lead must be `NEW`
  - Lead type mismatch
  - Lead is already assigned
  - No eligible advisor found
- `404 Not Found`
  - Lead not found

Example call:
```bash
curl -X POST http://localhost:3000/distribution/assign \
  -H "Content-Type: application/json" \
  -d '{"leadId":"2e4ee916-2d24-4d85-a8f0-58ce90f4df46","type":"AUTO"}'
```
