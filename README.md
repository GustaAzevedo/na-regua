# Na Régua

Booking for barbershops. Customers pick a free time without creating an account, and the owner runs the day from one agenda.

It started in 2022 as a college project, with an Angular front end and a Laravel API. This version is a rewrite of the same problem, with none of the original code.

## Run it

You only need [Docker](https://docs.docker.com/get-docker/). Download or clone this repository, then:

- **Windows:** open `start.bat`
- **Mac or Linux:** run `sh start.sh`

It opens at <http://localhost:8090> with a sample shop. To see the owner's agenda, go to <http://localhost:8090/entrar> and sign in as `demo@naregua.local`. The start script writes the password to `.env`, in `NAREGUA_DEMO_PASSWORD`.

The interactive API documentation is at <http://localhost:8090/api/swagger-ui/index.html>. To stop, use `stop.bat` or `sh stop.sh`. Your data stays.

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
