-- One schema per context. No foreign key crosses them, so each one can move out on its own later.
create extension if not exists btree_gist;

create schema identity;
create schema shop;
create schema booking;

create table identity.owner (
    id            uuid primary key,
    email         varchar(254) not null constraint owner_email_unique unique,
    password_hash varchar(100) not null,
    created_at    timestamptz  not null default now()
);

create table shop.barbershop (
    id         uuid primary key,
    owner_id   uuid        not null constraint barbershop_owner_unique unique,
    slug       varchar(40) not null constraint barbershop_slug_unique unique,
    name       varchar(80) not null,
    phone      varchar(15) not null,
    city       varchar(80) not null,
    time_zone  varchar(60) not null,
    created_at timestamptz not null default now()
);

create table shop.opening_period (
    shop_id uuid     not null references shop.barbershop (id) on delete cascade,
    weekday smallint not null check (weekday between 1 and 7), -- 1 is Monday, as in ISO 8601
    opens   time     not null,
    closes  time     not null,
    primary key (shop_id, weekday, opens),
    check (opens < closes)
);

create table shop.offered_service (
    id               uuid primary key,
    shop_id          uuid        not null references shop.barbershop (id) on delete cascade,
    name             varchar(80) not null,
    duration_minutes integer     not null check (duration_minutes between 15 and 240),
    price_cents      integer     not null check (price_cents >= 0),
    position         integer     not null
);
create index offered_service_shop on shop.offered_service (shop_id);

create table booking.appointment (
    id               uuid primary key,
    shop_id          uuid        not null,
    service_name     varchar(80) not null,
    price_cents      integer     not null check (price_cents >= 0),
    customer_name    varchar(80) not null,
    customer_phone   varchar(15) not null,
    starts_at        timestamptz not null,
    ends_at          timestamptz not null,
    status           varchar(10) not null check (status in ('BOOKED', 'COMPLETED', 'CANCELED')),
    cancel_code_hash char(64)    not null,
    created_at       timestamptz not null default now(),
    check (starts_at < ends_at),
    -- The database has the last word: two active appointments never share a minute in the same shop.
    constraint appointment_no_overlap exclude using gist (
        shop_id with =,
        tstzrange(starts_at, ends_at, '[)') with &&
    ) where (status <> 'CANCELED')
);
create index appointment_day on booking.appointment (shop_id, starts_at);
