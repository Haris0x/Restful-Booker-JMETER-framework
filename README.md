# Restful-Booker performance test framework

JMeter performance tests for [Restful-Booker](https://restful-booker.herokuapp.com), a public hotel booking API made for testing practice. One test plan covers three types of test: smoke, load and spike.

| | |
|---|---|
| **Load test** | 10 users for 5 minutes, about 128 API calls per user |
| **Latest load result** | 1,276 requests, 0 failed, 95% within 249 ms. See the [full report](#full-load-test-report). |
| **Limits** | Under 1% failed, and 95% of requests within 1 second |
| **Maximum users** | 10, because this is a shared practice server |

**Contents:** [Quick start](#quick-start) · [Running tests](#running-tests) · [Test types](#test-types) · [User journey](#user-journey) · [Results](#results) · [Settings](#settings) · [Project structure](#project-structure) · [How it works](#how-it-works) · [Troubleshooting](#troubleshooting) · [Limits of these results](#limits-of-these-results)

## Quick start

You need Java 8 or newer and [JMeter 5.6.3](https://jmeter.apache.org/download_jmeter.cgi). No plugins are needed. The commands below are for PowerShell.

**1. Get the project**

```powershell
git clone https://github.com/Haris0x/Restful-Booker-JMETER-framework.git
cd Restful-Booker-JMETER-framework
```

**2. Set `JMETER_HOME`** to the JMeter folder that contains `bin`. Use your own path:

```powershell
[Environment]::SetEnvironmentVariable("JMETER_HOME", "C:\tools\apache-jmeter-5.6.3", "User")
```

Close PowerShell and open it again. To set it for the current window only, use `$env:JMETER_HOME = "C:\tools\apache-jmeter-5.6.3"`.

**3. Add the sign-in details**

```powershell
Copy-Item config/local.properties.example config/local.properties
```

Fill in both values. They are the default username and password in the [API documentation](https://restful-booker.herokuapp.com/apidoc/index.html), under **Auth > CreateToken**. Git ignores this file.

**4. Run the smoke test**

```powershell
.\scripts\run.ps1 -Type smoke
```

After about 30 seconds it should end with `PASSED: all limits met`.

## Running tests

### With the script (recommended)

```powershell
.\scripts\run.ps1 -Type smoke
.\scripts\run.ps1 -Type load
.\scripts\run.ps1 -Type spike
```

The script:

1. checks that JMeter and the sign-in details are there, and refuses to run more than 10 users
2. runs JMeter without its window, using the settings file for the chosen type
3. builds the HTML report and lists any failed requests by type
4. compares the results with the limits, and returns exit code 1 if one is broken

The last step matters because JMeter alone reports success even when requests fail.

Each run gets its own folder, `results/<type>-<date and time>/`:

| File | Contents |
|---|---|
| `report/index.html` | The HTML report, with tables and charts |
| `results.jtl` | The raw results, one line per request |
| `jmeter.log` | JMeter's own log |

### In the JMeter window

This is useful for looking at the plan or for a quick check:

1. Open `test-plans/booking-journey.jmx` with **File > Open**. It reads the files in `config` by itself.
2. Click **Start**. It runs the smoke test.
3. See the outcome in **View Results Tree** and **Summary Report**.

To run another type, click **Settings** in the tree and change `testType` to `load` or `spike`. Use **Run > Clear All** between runs. The window does not check the limits, so use the script for real results.

### Without PowerShell

This gives the same report, but does not check the limits. JMeter needs a new `results` folder for each run.

```
jmeter -n -t test-plans/booking-journey.jmx -q config/common.properties -q config/smoke.properties -q config/local.properties -l results/manual/results.jtl -j results/manual/jmeter.log -e -o results/manual/report
```

## Test types

All three use the same test plan. Only the settings file changes.

| Type | Question it answers | Users | Start-up | Stops after | Failed requests | 95% of requests within |
|---|---|---|---|---|---|---|
| Smoke | Do the script and data work? | 1 | Immediate | 1 journey | None | Not checked |
| Load | Is the API steady under normal use? | 10 | 30 seconds | 5 minutes | Under 1% | 1 second |
| Spike | What if everyone arrives at once? | 10 | 1 second | 1 minute | Under 5% | 1 second |

Load and spike use `loops=-1`, which repeats the journey until the time is up. The time includes the start-up.

The limits are recommended values, because the API has no published targets. The time limit was set after the first runs, where 95% of requests finished within about 0.25 seconds. One second leaves room for normal variation on a shared server.

## User journey

Each user signs in, then creates, views, finds, updates and deletes a booking. That is 7 API calls per journey, with a pause of 1 to 3 seconds before each one.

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

**In load run 2, this added up to:**

| | |
|---|---|
| Journeys per user | About 18 |
| API calls per user | About 128 (from 119 to 133) |
| All API calls | 1,276, or 4.29 per second |

The number varies between users because the pauses are random and some users start later.

## Results

Run on 2026-12-22 from one computer. The figures cover all requests, without the setUp checks.

| Run | Requests | Failed | Average | Median | 95% within | Slowest | Per second | Limits |
|---|---|---|---|---|---|---|---|---|
| Smoke | 7 | 0 (0%) | 287 ms | 220 ms | 690 ms | 690 ms | 0.61 | Passed |
| Load, run 1 | 1,245 | 8 (0.64%) | 282 ms | 220 ms | 235 ms | 6,230 ms | 4.18 | Passed |
| Load, run 2 | 1,276 | 0 (0%) | 239 ms | 220 ms | 249 ms | 796 ms | 4.29 | Passed |
| Spike | 265 | 0 (0%) | 238 ms | 219 ms | 263 ms | 675 ms | 4.51 | Passed |

**Load run 2, by request:**

| Request | Count | Failed | Average | Median | 95% within | Slowest |
|---|---|---|---|---|---|---|
| `POST /auth` | 184 | 0 | 258 ms | 221 ms | 664 ms | 677 ms |
| `POST /booking` | 184 | 0 | 242 ms | 220 ms | 353 ms | 684 ms |
| `GET /booking/{id}` | 183 | 0 | 226 ms | 220 ms | 229 ms | 666 ms |
| `GET /booking` (search) | 182 | 0 | 236 ms | 220 ms | 235 ms | 775 ms |
| `PUT /booking/{id}` | 182 | 0 | 229 ms | 220 ms | 231 ms | 789 ms |
| `DELETE /booking/{id}` | 182 | 0 | 232 ms | 220 ms | 229 ms | 796 ms |
| `GET /booking/{id}` (deleted) | 179 | 0 | 251 ms | 220 ms | 659 ms | 682 ms |

### What the results show

- **The API restarted during load run 1.** At 17:01:22, new booking IDs dropped from above 5,600 to 16, and requests stalled for up to 6 seconds. The restart cleared every sign-in, so 8 requests failed with status 403. All users recovered on their next journey. The run was repeated, and both results are shown.
- **Load and spike are almost the same.** Ten users arriving at once did not slow the API down. Only sign-in was slower on average, at 328 ms against 258 ms in load run 2, because it is each user's first request and has to open the connection.
- **Most slow requests opened a new connection.** This took about 670 ms, against about 220 ms on an open one.

![Statistics table from the report for load run 2](docs/load-report.png)

### Full load test report

The HTML report for load run 2, with all charts, is in [docs/load-test-report](docs/load-test-report).

| | Result | Limit | Met |
|---|---|---|---|
| Failed requests | 0 of 1,276 (0%) | Under 1% | Yes |
| 95% of requests within | 249 ms | 1 second | Yes |

GitHub shows HTML files as code, so clone or download the repository and open `docs/load-test-report/index.html` in a browser. **Statistics** on the first page has the figures for each request, and **Charts** shows how they changed during the run.

A transaction that was cut off when time ran out can show a minimum of 0 ms.

## Settings

The test plan has no fixed users, times or addresses. They all come from `config`:

| File | Contents |
|---|---|
| `common.properties` | API address, timeouts, pauses and report options |
| `smoke.properties`, `load.properties`, `spike.properties` | Users, length and limits for each type |
| `local.properties` | Your sign-in details. Not in Git. |

| Setting | Meaning |
|---|---|
| `users` | Number of users. The script allows up to 10. |
| `rampup.seconds` | The time over which the users start |
| `loops` | Journeys per user. `-1` repeats until the time is up. |
| `duration.seconds` | When the test stops |
| `limit.error.percent` | The run fails if this share of requests or more fails. `0` allows no failures. |
| `limit.p95.ms` | The run fails if the 95% time is above this. `0` means it is not checked. |

**To add a test type,** copy a settings file, for example to `config/soak.properties`, and add its name to the `ValidateSet` list at the top of `scripts/run.ps1`. The test plan stays the same.

## Project structure

```
├── config/                     settings, one file per test type, and the sign-in template
├── test-data/bookings.csv      20 made-up bookings
├── test-plans/booking-journey.jmx
├── scripts/run.ps1             runs a test, builds the report and checks the limits
├── docs/                       full report for load run 2, and a screenshot
└── results/                    created by each run, not in Git
```

## How it works

- **Test data:** users share `bookings.csv` and start again at the end. The names include accents and an apostrophe, to test encoding. Each last name gets a unique ending, so a search finds only that user's booking.
- **Independent users:** each user changes and deletes only its own booking. When time runs out partway through a journey, up to 10 test bookings can be left behind.
- **Sign-in on every journey:** the API's site says it resets every 10 minutes. Signing in again lets users recover.
- **Content checks:** the API answers 200 even for a wrong password, so the test checks for the token. Bookings are compared with the data that was sent.
- **After a failure:** the user starts a new journey, so one problem does not cause a chain of false failures.
- **Pauses** make users behave more like people. They are not counted in transaction times.
- **setUp checks are left out of the report,** so the figures cover only the users' requests.
- **Result views:** the two listeners in the plan are for the JMeter window. They write no files, and command-line runs use the raw results file instead.

## Troubleshooting

| Problem | What to do |
|---|---|
| `JMeter was not found` | Set `JMETER_HOME`, then open a new PowerShell window. Or add `-JMeterHome <folder>` to the command. |
| `run.ps1` opens in Notepad | You are in Command Prompt. Use PowerShell. |
| `run.ps1 is not recognized` | Put the folder in front: `.\scripts\run.ps1`, or `.\run.ps1` inside `scripts` |
| Windows blocks the script | Use `powershell -ExecutionPolicy Bypass -File .\scripts\run.ps1 -Type smoke` |
| `config/local.properties is missing` | Copy the example file, as in step 3 of the quick start |
| A short burst of 403, 404 or 405 errors | The API probably reset during the run. Run the test again. |

## Limits of these results

- They come from one computer and a shared public server. They show how the framework works, not how much load the API can take.

## Use of AI

This project was built with AI-assisted coding. [PROMPTS.md](PROMPTS.md) lists the tool, the prompts in summary, and the plan.
