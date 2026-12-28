# Na Régua

Booking for barbershops. Customers pick a free time without creating an account, and the owner runs the day from one agenda.

*[Leia em português](README.pt-BR.md)*

| Customer: book a time | Owner: run the day |
|---|---|
| <img src="docs/images/booking.gif" width="270" alt="Recording of a booking on a phone: service, day, time, name and confirmation"> | <img src="docs/images/agenda.gif" width="560" alt="Recording of the weekly agenda. A booking is dragged over a taken time, which turns red, and then to a free one"> |

The screens are in English and Portuguese. All customers shown are fictional.

## The problem

A small barbershop usually books by message. The customer waits for an answer, and the owner stops cutting hair to give one. One mistake puts two people in the same chair at the same time.

| What the shop needs | What the system does |
|---|---|
| Never two customers at the same time | The database itself refuses any overlap, even between requests that arrive together |
| Customers who don't want another account | Name and phone are enough. A private link cancels the booking |
| Knowing who is next with a glance | The agenda shows the day, the week or the month, with a line at the current time and the next customer on the side |
| Services with different durations | Only the times that fit the chosen service appear |

It started in 2022 as a college project, with an Angular front end and a Laravel API. This version is a rewrite of the same problem, with none of the original code. The needs above come from reviewing that project. Interviews with shop owners come before any commercial use.

## Run it

1. **Install [Docker Desktop](https://www.docker.com/products/docker-desktop/)** and open it. It is the only thing you need.
2. **[Download the project](https://github.com/GustaAzevedo/na-regua/archive/refs/heads/main.zip)** and extract the ZIP file, or clone the repository.
3. **Start it.** On Windows, open `start.bat`. On Mac or Linux, run `sh start.sh` in the project folder.

The first start downloads everything and takes a few minutes. After that, your browser opens by itself.

| Open | To see |
|---|---|
| <http://localhost:8090> | The sample shop, as a customer |
| <http://localhost:8090/sign-in> | The owner's agenda. Sign in as `demo@naregua.local` with the `NAREGUA_DEMO_PASSWORD` value from the `.env` file |
| <http://localhost:8090/api/swagger-ui/index.html> | The interactive API documentation |

**Try this:** choose *Haircut*, pick a time and book it with any name and `(48) 90000-0000`. Then open the shop again: that time is gone. Sign in as the owner to find it in the agenda.

To stop, use `stop.bat` or `sh stop.sh`. Your data stays.

<details>
<summary>If something goes wrong</summary>

| What you see | What to do |
|---|---|
| Docker is missing | Install Docker Desktop, open it and start again |
| Docker is closed or still starting | Open Docker Desktop, wait until it says it is running and start again |
| `port is already allocated` | In `.env`, change `NAREGUA_PORT=8090` to a free number, such as `8095`, and start again |
| Windows warns that the file came from the internet | `start.bat` and `scripts/start.ps1` are short text files. Open them in Notepad to see what they do |

</details>

## How it is built

```text
browser ── app (nginx + Angular) ── api (Spring Boot) ── db (PostgreSQL)
           the only open door        internal            internal, no internet
```

One application with three separate contexts:

| Context | Owns | Doesn't know about |
|---|---|---|
| `identity` | Owner accounts and login | Shops and appointments |
| `shop` | Profile, opening hours, services and prices | Accounts and appointments |
| `booking` | Free times and appointments | How a shop is stored or edited |

Each context has `domain` (plain Java), `application` (use cases) and `adapter` (HTTP and database), plus its own database schema. Booking declares what it needs from a shop in `ShopCatalog`, and a single class translates. [`ArchitectureTest`](backend/src/test/java/com/naregua/ArchitectureTest.java) fails the build when code crosses a border.

### Decisions and what they cost

| Decision | Why | Cost |
|---|---|---|
| An exclusion constraint in PostgreSQL decides who gets a time | Checking before saving fails when two requests arrive together | Booking depends on PostgreSQL |
| One application, not microservices | One click to run, one thing to operate | Everything starts and stops together |
| Session in an HttpOnly cookie, no token in the browser storage | A malicious script can't read the session | Needs CSRF protection. Restarting the API ends the sessions |
| SQL written by hand, no JPA | The central rule lives in SQL, and domain objects are immutable | More SQL to write |
| Service name and price copied into the appointment | History doesn't change when the price does | Repeated data, on purpose |

## Security

Every line has a test or a check behind it.

| Attack | Defense | Proof |
|---|---|---|
| SQL injection | Every value goes as a parameter | [`SecurityTest`](backend/src/test/java/com/naregua/SecurityTest.java), with 8 payloads on search, login and sign-up |
| A forgotten route left open | Everything is denied unless listed. Owner routes ask for the `OWNER` role | The test reads the routes from the running application and tries each one without a login |
| Reading another shop's agenda | The shop comes from the session, never from the request | [`ApiTest`](backend/src/test/java/com/naregua/ApiTest.java) |
| Password guessing | 5 failures per visitor and account, 50 per account, then a 15-minute wait | `SecurityTest` |
| Floods and scanners | Limits in nginx and by route in the API. Insisting blocks the address for 15 minutes | `SecurityTest` |
| Pretending to be another address | nginx discards the address that the visitor sends | Tried by hand against the running system |
| Form bots | A hidden field that people never see | `SecurityTest` and `book.spec.ts` |
| Filling the calendar with fake bookings | Up to 3 upcoming bookings per phone in each shop | `ApiTest` |
| Damage after breaking into the API | Its database user owns only its own data. The container has no root, no Linux capabilities and a read-only disk | Tried by hand: reading files, running programs and creating users are refused |
| Vulnerable libraries and leaked secrets | OSV-Scanner and Gitleaks on every change, and weekly updates from Dependabot | [`ci.yml`](.github/workflows/ci.yml) |

Customer names and phones are erased 180 days after the appointment. The shop keeps the history without the person.

**On the internet**, follow the [production checklist](docs/production.md). The counters live in memory, which suits one instance.

## Tests

```bash
cd backend && mvn verify
cd frontend && npm ci && npm test -- --watch=false
```

Requires JDK 17, Maven 3.9+, Node 22 and Docker. There are 68 tests in the backend and 28 in the screens. With the system running, `npm run e2e` goes through seven whole flows in Chrome, such as booking with the keyboard and dragging to another time. The API tests use real HTTP, cookies and PostgreSQL, including 12 customers racing for the same time. The acceptance criteria and the test behind each one are in the [spec](docs/specs/agendamento/requirements.md), in Portuguese.

To develop, copy `.env.example` to `.env` and fill in the passwords, or use the one the start script created. Start only the database with `docker compose -f docker-compose.dev.yml up -d`, run the backend from your IDE and the screens with `npm start`.

No password lives in the code. On your computer, the start script creates random ones in `.env`, which Git ignores. In the pipeline, they come from the repository secrets `NAREGUA_DB_PASSWORD`, `NAREGUA_APP_DB_PASSWORD` and `NAREGUA_DEMO_PASSWORD`. Without a secret, the start script creates a random value for that run.

## The screens

They are part of the same design system as [MLConf](https://github.com/GustaAzevedo/ml-conferencia): one foundation with a 4 px grid, and each product changes only its colors. The calendar and the agenda were built for this project. Everything that can be dragged can also be done with buttons and with the keyboard, and both languages have the same type, so a missing text doesn't compile.

## Limits of this version

One barber per shop. No payments, reminders, holidays or password recovery.

## Stack

Angular 21, TypeScript, Java 17, Spring Boot 4.2, Spring Security, PostgreSQL 16, Flyway, JUnit, Testcontainers, ArchUnit, Vitest, Docker, GitHub Actions

## License

[MIT](LICENSE)
