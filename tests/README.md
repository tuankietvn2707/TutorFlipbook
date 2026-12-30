# Library regression checks

Use Node.js 26 with npm and Bun 1.5. Run the following commands from the project root.

```sh
bun install --frozen-lockfile
npm run lint
npm test
npm run build
```

The integration suite uses the Firebase Web SDK, a synthetic verified user and an in-memory IndexedDB. It connects to the Firestore emulator on 127.0.0.1 port 18080 with project ID `demo-tutorflipbook`. It never needs production credentials. Start a disposable emulator with the repository rules in another terminal.

```sh
java -jar /path/to/cloud-firestore-emulator-v1.23.0.jar --host 127.0.0.1 --port 18080 --project_id demo-tutorflipbook --rules firestore.rules
```

Run `npm run test:cloud`. A warning about incomplete data is expected when the test removes a chunk from its own fixture. Stop the emulator after the run.

## Upgrade behavior

Signed-in libraries and lesson notes are isolated per user and email. Older local records without reliable ownership stay available when signed out. They are never assigned to an account automatically. Previously synced content is downloaded from the account's Firebase library on demand.

The cloud button pushes complete local changes only. When a book has missing pages or an incomplete audio track, the reader stops and keeps the previous local copy. A conflicting edit from a different device is rejected to preserve both versions. For a manual smoke test use disposable one-page and multi-page PDFs, reopen the library, add a second audio file and verify both tracks after a reload.
