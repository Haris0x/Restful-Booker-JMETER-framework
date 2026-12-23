# How AI was used in this project

**Tool:** Claude Code, for planning, writing the test plan, the script and the documents, and running the tests.

I agreed the plan first. The framework was then built in small steps and checked with real runs. I chose the site, the test types and a separate repository, then used the first results to improve the limits and make the plan easier to run.

The prompts below are summarised, not copied word for word.

## Prompts, in order

| # | What I asked for | What came out of it |
|---|---|---|
| 1 | **A detailed plan before building.** Cover everything the assignment asks for: plan structure, settings, test data, checks, command-line runs and reports, with about 10 users on a public practice site. | A plan for Restful-Booker with smoke, load and spike tests. |
| 2 | **A structured design brief.** Act as a senior QA automation expert and cover thread groups, requests, CSV data, assertions, reports and distributed runs. Don't invent targets, and label every assumption. | Facts, assumptions and recommended values are kept apart. The risks were listed before anything was built. |
| 3 | **A tighter time limit.** The first runs were much faster than the planned limits. | The limit for load and spike went from 3 and 5 seconds to 1 second. |
| 4 | **A plan that runs when it is opened.** Open the `.jmx` file in JMeter, click Start, and it should work. | The plan loads its own settings and shows the results in the JMeter window. |

## The plan

This version is updated to match the finished framework.

### Goal

One maintainable JMeter test plan, driven by settings files. It runs from the command line, checks its responses and creates an HTML report. The aim is to show how the framework is built, not to create heavy load.

### Test types

| Type | Users | Start-up | Length | Failed requests | 95% of requests within |
|---|---|---|---|---|---|
| Smoke | 1 | Immediate | 1 journey | None | Not checked |
| Load | 10 | 30 seconds | 5 minutes | Under 1% | 1 second |
| Spike | 10 | 1 second | 1 minute | Under 5% | 1 second |

The limits are recommended values, because the API has no published targets.

### User journey

Sign in, create a booking, view it, search for it, update it, delete it, and check that it is gone. Creating, updating and deleting matter most, because they change data and depend on a sign-in and an ID passed between requests.

### Main risks

| Risk | Response |
|---|---|
| The server resets and clears all bookings and sign-ins | Sign in at the start of every journey, so users recover by themselves |
| JMeter reports success even when requests fail | The script checks the limits and returns a failure code |
| A wrong password still returns status 200 | Check that a token came back, not only the status |
| Results vary on a shared public server | Report the date, and make no claims about the API's capacity |

### Design rules

- **Settings outside the plan:** users, times, limits and the address are in `config`.
- **Test data in a CSV file:** 20 made-up bookings, including accents and an apostrophe.
- **Independent users:** each user changes and deletes only its own booking.
- **Content checks:** responses are compared with the data that was sent.
- **Early stop:** a setUp step checks the API and the sign-in before the users start.
- **A cap of 10 users:** the script refuses to run more.
- **No secrets in Git:** the sign-in details and results are ignored.

### Build order

1. Folders, settings and test data
2. The booking journey
3. Status and content checks
4. The run script, with the report and limits
5. Final load and spike settings, after real runs
6. README and results

### How the work was checked

Smoke, load and spike were all run against the live API, and all met their limits. In the first load run, the API restarted and 8 of 1,245 requests failed. The run was repeated with no failures, and both results are in the [README](README.md).
