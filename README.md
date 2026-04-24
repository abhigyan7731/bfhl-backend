# BFHL Backend API

REST API for the SRM Full Stack Engineering Challenge (Round 1).

## How to run

```bash
npm install
node server.js
```

Server runs on `http://localhost:3001`

## API

**POST /bfhl**

Send a JSON body with a `data` array of node strings:

```json
{
  "data": ["A->B", "A->C", "B->D"]
}
```

Returns hierarchies, invalid entries, duplicate edges, and a summary.
