# Na Régua

Booking for barbershops. Customers pick a free time without creating an account, and the owner runs the day from one agenda.

| Customer: book a time | Owner: run the day |
|---|---|
| <img src="docs/images/booking.gif" width="270" alt="Recording of a booking on a phone. A haircut is booked for 9:45, and the times that would overlap it disappear for the next customer"> | <img src="docs/images/agenda.jpg" width="560" alt="Owner agenda with sample customers along a vertical ruler and the next customer highlighted"> |

In the recording, Ana books a 45-minute haircut at 9:45. For the next customer, every time that would overlap it is gone. The screens are in Portuguese.

It started in 2022 as a college project, with an Angular front end and a Laravel API. This version is a rewrite of the same problem, with none of the original code.

## Run it

1. **Install [Docker Desktop](https://www.docker.com/products/docker-desktop/)** and open it. It is the only thing you need.
2. **[Download the project](https://github.com/GustaAzevedo/na-regua/archive/refs/heads/main.zip)** and extract the ZIP file, or clone the repository.
3. **Start it.** On Windows, open `start.bat`. On Mac or Linux, run `sh start.sh` in the project folder.

The first start downloads everything and takes a few minutes. After that, your browser opens by itself.

| Open | To see |
|---|---|
| <http://localhost:8090> | The sample shop, as a customer |
| <http://localhost:8090/entrar> | The owner's agenda. Sign in as `demo@naregua.local` with the `NAREGUA_DEMO_PASSWORD` value from the `.env` file |
| <http://localhost:8090/api/swagger-ui/index.html> | The interactive API documentation |

**Try this:** choose *Corte* (haircut), pick a time and book it with any name and `(48) 90000-0000`. Then open the shop again: that time is gone. Sign in as the owner to find it in the agenda.

To stop, use `stop.bat` or `sh stop.sh`. Your data stays.

### If something goes wrong

The start script prints its messages in Portuguese.

| What you see | What to do |
|---|---|
| `Falta o Docker Desktop` (Docker is missing) | Install Docker Desktop, open it and start again |
| `O Docker Desktop esta fechado` (Docker is closed) | Open Docker Desktop, wait until it says it is running and start again |
| `port is already allocated` | In `.env`, change `NAREGUA_PORT=8090` to a free number, such as `8095`, and start again |
| Windows warns that the file came from the internet | `start.bat` and `scripts/start.ps1` are short text files. Open them in Notepad to see what they do |

## Three contexts, clear borders

| Context | Owns | Doesn't know about |
|---|---|---|
| `identity` | Owner accounts and login | Shops and appointments |
| `shop` | Profile, opening hours, services and prices | Accounts and appointments |
| `booking` | Free times and appointments | How a shop is stored or edited |

Each context has `domain` (plain Java), `application` (use cases) and `adapter` (HTTP and database). Booking needs to read shops, so it declares what it needs in `ShopCatalog`, and a single class translates the shop model into its own. Each context also has its own database schema, with no foreign key between them.

[`ArchitectureTest`](backend/src/test/java/com/naregua/ArchitectureTest.java) fails the build when code crosses a border.

The front end follows the same split: `account`, `shop`, `booking` and `agenda`.

```text
browser ── app (nginx + Angular) ── api (Spring Boot) ── db (PostgreSQL)
           the only open door        internal            internal, no internet
```

## Problems the rewrite solves

| In 2022 | Now |
|---|---|
| Nothing stopped two customers from booking the same time | PostgreSQL rejects any overlap, even when requests arrive together |
| Anyone could list all users and appointments | Private by default. Only shop pages and booking are public |
| The API token was written in the front end | Session in an HttpOnly cookie, with CSRF protection |
| The new account's password was its email | At least 10 characters, stored with bcrypt |
| The weekday was right only in time zones behind UTC | Every date is calculated in the shop's time zone, and tested in four |

## Rules

- Appointments start every 15 minutes, up to 60 days ahead, and must fit inside one opening period.
- Each shop serves one customer at a time.
- An appointment keeps the service name and price of the booking moment.
- Customers cancel before the start, with the code they received. The owner can cancel at any time and complete after the start.

## Tests

```bash
cd backend && mvn verify
cd frontend && npm ci && npm test -- --watch=false
```

Requires JDK 17, Maven 3.9+, Node 22 and Docker. Domain rules run without a container. The API tests use real HTTP, cookies and PostgreSQL, including 12 customers racing for the same time.

To develop, start only the database with `docker compose -f docker-compose.dev.yml up -d`, run the backend from your IDE and the screens with `npm start`.

## Security of the local setup

- Published only on `127.0.0.1`. The API and the database have no open port.
- The start script creates random passwords in `.env`, which Git ignores.
- The API runs without root, with a read-only file system and no Linux capabilities.
- Before putting it on the internet: use HTTPS, set `NAREGUA_SECURE_COOKIE=true`, and turn off the API documentation. The limit on login and booking attempts counts by address, so behind another proxy it needs the real visitor address.

## Stack

Angular 21, TypeScript, Java 17, Spring Boot 3.5, Spring Security, PostgreSQL 16, Flyway, JUnit, Testcontainers, ArchUnit, Docker

## License

[MIT](LICENSE)
