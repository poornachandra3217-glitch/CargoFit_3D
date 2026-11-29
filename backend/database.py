import csv
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

from .models import Cargo, Truck

ROOT = Path(__file__).resolve().parents[1]
DATASETS = ROOT / "datasets"
MODELS = {"trucks": Truck, "cargo": Cargo}


@contextmanager
def connection():
    path = os.environ.get("CARGOFIT_DB", str(ROOT / "backend" / "cargofit.sqlite3"))
    db = sqlite3.connect(path)
    try:
        with db:
            yield db
    finally:
        db.close()


def sample(filename, model):
    with (DATASETS / filename).open(newline="", encoding="utf-8") as handle:
        return [model.model_validate(row) for row in csv.DictReader(handle)]


def initialize():
    with connection() as db:
        for table in MODELS:
            db.execute(f"CREATE TABLE IF NOT EXISTS {table} (id TEXT PRIMARY KEY, data TEXT NOT NULL)")
        db.execute("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY)")
        if db.execute("INSERT OR IGNORE INTO settings VALUES ('seeded')").rowcount:
            for table, filename in (("trucks", "trucks.csv"), ("cargo", "cargo_30.csv")):
                for item in sample(filename, MODELS[table]):
                    insert(db, table, item)


def insert(db, table, item):
    db.execute(f"INSERT INTO {table} VALUES (?, ?)", (item.id, item.model_dump_json()))


def get_all(db, table):
    rows = db.execute(f"SELECT data FROM {table} ORDER BY rowid")
    return [MODELS[table].model_validate_json(row[0]) for row in rows]


if __name__ == "__main__":
    initialize()
