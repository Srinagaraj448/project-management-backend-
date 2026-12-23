# TrackDesk backend

API for the TrackDesk project and QA tracker. Built with Express 5 and MongoDB.

## Run it

1. Run `npm install`.
2. Copy `.env.example` to `.env` and fill in your database address and a long random `JWT_SECRET`.
3. Run `npm start`. The API listens on http://localhost:5000.

New accounts always start as a normal user. Set the first admin's `role` to `admin` in the database.

Keep `.env` out of git. Uploaded files are stored in `uploads/` and `private-uploads/`, which are also not in git.

## Test it

```bash
npm test
```

Tests use a temporary in-memory database, never the one in `.env`.
To include the Excel import test, set `ARKASERVE_XLSX` to the path of the ArkaServe workbook.
