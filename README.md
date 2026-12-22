# Restful-Booker performance tests

A small JMeter framework that tests [Restful-Booker](https://restful-booker.herokuapp.com), a public hotel booking API made for testing practice. It never uses more than 10 users.

## Setup

1. Install Java 8 or newer and [JMeter 5.6.3](https://jmeter.apache.org/download_jmeter.cgi). No plugins are needed.
2. Set `JMETER_HOME` to the JMeter folder that contains `bin`:

   ```powershell
   $env:JMETER_HOME = "C:\tools\apache-jmeter-5.6.3"
   ```

3. Create the sign-in file:

   ```powershell
   Copy-Item config/local.properties.example config/local.properties
   ```

4. Fill in both values. They are the default username and password in the [API documentation](https://restful-booker.herokuapp.com/apidoc/index.html), under **Auth > CreateToken**. Git ignores this file.

## Run

```powershell
.\scripts\run.ps1 -Type smoke
.\scripts\run.ps1 -Type load
.\scripts\run.ps1 -Type spike
```

If Windows blocks the script, start it with `powershell -ExecutionPolicy Bypass -File .\scripts\run.ps1 -Type smoke`.

Each run creates `results/<type>-<date and time>/` with:

- `report/index.html`: the HTML report
- `results.jtl`: the raw results
- `jmeter.log`

The script prints the figures and returns exit code 1 if a limit is broken. JMeter alone reports success even when requests fail.

**In the JMeter window**, for looking at the plan or a quick check:

1. Open `test-plans/booking-journey.jmx` with **File > Open**. It reads the files in `config` by itself.
2. Click **Start**. It runs the smoke test.
3. See the outcome in **View Results Tree** and **Summary Report**.

To run another type, click **Settings** in the tree and change `testType` to `load` or `spike`. Use **Run > Clear All** between runs. The window does not check the limits, so use the script for real results.

**Without PowerShell**, use JMeter directly. This gives the same report, but does not check the limits. JMeter needs a new `results` folder for each run.

```
jmeter -n -t test-plans/booking-journey.jmx -q config/common.properties -q config/smoke.properties -q config/local.properties -l results/manual/results.jtl -j results/manual/jmeter.log -e -o results/manual/report
```

## Test types

All three use the same test plan. Only the settings file changes.

| Type | Users | Start-up | Length | Failed requests | 95% of requests within |
|---|---|---|---|---|---|
| Smoke | 1 | Immediate | 1 journey | None | Not checked |
| Load | 10 | 30 seconds | 5 minutes | Under 1% | 1 second |
| Spike | 10 | 1 second | 1 minute | Under 5% | 1 second |

The limits are recommended values, because the API has no published targets. The time limit was set after the first runs, where 95% of requests finished within about 0.25 seconds. One second leaves room for normal variation on a shared server.

## Results

Run on 2026-12-22 from one computer. The figures cover all requests, without the setUp checks.

| Run | Requests | Failed | Average | Median | 95% within | Slowest | Per second | Limits |
|---|---|---|---|---|---|---|---|---|
| Smoke | 7 | 0 (0%) | 287 ms | 220 ms | 690 ms | 690 ms | 0.61 | Passed |
| Load, run 1 | 1,245 | 8 (0.64%) | 282 ms | 220 ms | 235 ms | 6,230 ms | 4.18 | Passed |
| Load, run 2 | 1,276 | 0 (0%) | 239 ms | 220 ms | 249 ms | 796 ms | 4.29 | Passed |
| Spike | 265 | 0 (0%) | 238 ms | 219 ms | 263 ms | 675 ms | 4.51 | Passed |

- **The API restarted during load run 1.** At 17:01:22, new booking IDs dropped from above 5,600 to 16, and requests stalled for up to 6 seconds. The restart cleared every sign-in, so 8 requests failed with status 403. All users recovered on their next journey. The run was repeated, and both results are shown.
- **Load and spike are almost the same.** Ten users arriving at once did not slow the API down. Only sign-in was slower on average, at 328 ms against 258 ms in load run 2, because it is each user's first request and has to open the connection.
- **Most slow requests opened a new connection.** This took about 670 ms, against about 220 ms on an open one.

Load run 2:

![Statistics table from the load test report](docs/load-report.png)

In the report, a transaction that was cut off when time ran out can show a minimum of 0 ms.

## User journey

Each user repeats these steps, with a pause of 1 to 3 seconds before each request.

| Transaction | Request | Checks |
|---|---|---|
| 01 Sign in | `POST /auth` | Status 200, a token is returned |
| 02 Create and view | `POST /booking` | Status 200, a numeric ID is returned, the booking matches the data sent |
| | `GET /booking/{id}` | Status 200, the booking matches the data sent |
| | `GET /booking?firstname=&lastname=` | Status 200, the new booking is found |
| 03 Update | `PUT /booking/{id}` | Status 200, the booking has the new price |
| 04 Delete | `DELETE /booking/{id}` | Status 201, this API's answer for a successful delete |
| | `GET /booking/{id}` | Status 404, the booking is gone |

Before the users start, a setUp group loads any settings that were not given on the command line, then checks that the API is up and the sign-in works. If any of these fail, the test stops.

## Structure

```
config/         common settings, one file per test type, and the sign-in template
test-data/      20 made-up bookings
test-plans/     booking-journey.jmx
scripts/        run.ps1
docs/           report screenshot
```

- **Parameters:** the test plan has no fixed users, times or addresses. They all come from `config`.
- **Test data:** users share `bookings.csv` and start again at the end. The names include accents and an apostrophe, to test encoding. Each last name gets a unique ending, so a search finds only that user's booking.
- **Independent users:** each user changes and deletes only its own booking. When time runs out partway through a journey, up to 10 test bookings can be left behind.
- **Sign-in on every journey:** the API's site says it resets every 10 minutes. Signing in again lets users recover.
- **Token check:** the API answers 200 even for a wrong password, so the test checks for the token.
- **After a failure:** the user starts a new journey, so one problem does not cause a chain of false failures.
- **Result views:** the two listeners in the plan are for the JMeter window. They write no files, and command-line runs use the raw results file instead.
- **Pauses** are not counted in transaction times.

## Known limits

- The results come from one computer and a shared public server. They show how the framework works, not how much load the API can take.
- If the API resets during a run, expect a short burst of 403, 404 or 405 errors. Run the test again.
- More than one load computer is not needed for 10 users, and has not been tested. JMeter supports it with remote servers and the `-R` option. Each server needs its own copy of the CSV file, and each one runs the full number of users.
