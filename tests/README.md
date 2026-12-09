# DC Lab automated browser tests

Run npm run test:dc from the repository root. The runner starts the local Node HTTP server, executes the Stage 3–4 Playwright suite and the Stage 5 Playwright suite, then stops the server. Google Chrome is used through Playwright. Reports are written to tests/report-stage-a.json and tests/report-stage-b.json; screenshots are kept in tests/screenshots/

Individual suites: npm run test:dc:stage3-4 and npm run test:dc:stage5 (these expect the local server at 127.0.0.1:3456 to already be running).
