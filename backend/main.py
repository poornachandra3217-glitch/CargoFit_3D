import csv
import io
import sqlite3
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ValidationError

from . import database as storage
from .algorithms.greedy import rank_by_efficiency
from .algorithms.merge_sort import merge_sort
from .models import Cargo, Truck
from .optimizer import optimize

Table = Literal["trucks", "cargo"]


@asynccontextmanager
async def lifespan(app):
    storage.initialize()
    yield


app = FastAPI(title="CargoFit 3D", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[
    "http://localhost:5173", "http://127.0.0.1:5173",
], allow_methods=["GET", "POST", "PUT", "DELETE"], allow_headers=["Content-Type"])


class OptimizationRequest(BaseModel):
    truck_id: str
    cargo_ids: list[str] = Field(min_length=1, max_length=200)
    dataset: Literal["inventory", "30", "50", "100"] = "inventory"


class ImportRequest(BaseModel):
    csv_text: str = Field(min_length=1, max_length=250000)


@app.get("/api/inventory")
def inventory():
    with storage.connection() as db:
        return {table: storage.get_all(db, table) for table in storage.MODELS}


@app.get("/api/cargo/ranked")
def rank_cargo(by: Literal["profit", "weight", "volume", "efficiency"], truck_id: str = ""):
    with storage.connection() as db:
        cargo = storage.get_all(db, "cargo")
        if by != "efficiency":
            return merge_sort(cargo, key=lambda p: getattr(p, by), descending=True)
        trucks = storage.get_all(db, "trucks")
    truck = next((truck for truck in trucks if truck.id == truck_id), None)
    if truck is None:
        raise HTTPException(404, "Select a truck to calculate efficiency.")
    return rank_by_efficiency(cargo, truck.payload, truck.volume)


@app.get("/api/samples/{count}")
def samples(count: Literal["30", "50", "100"]):
    return storage.sample(f"cargo_{count}.csv", Cargo)


@app.post("/api/import", status_code=201)
def import_cargo(request: ImportRequest):
    reader = csv.DictReader(io.StringIO(request.csv_text.removeprefix("\ufeff")), strict=True)
    with storage.connection() as db:
        try:
            packages = [Cargo.model_validate(row) for row in reader]
            if not packages:
                raise HTTPException(422, "CSV needs a header and at least one cargo row.")
            for package in packages:
                storage.insert(db, "cargo", package)
        except (csv.Error, ValidationError) as error:
            raise HTTPException(422, f"Invalid cargo CSV near line {reader.line_num}. Check the sample headers and values.") from error
        except sqlite3.IntegrityError as error:
            raise HTTPException(409, "Cargo IDs must be unique. The import was rolled back.") from error
    return {"imported": len(packages)}


@app.post("/api/trucks", status_code=201)
def create_truck(truck: Truck):
    return create("trucks", truck)


@app.post("/api/cargo", status_code=201)
def create_cargo(cargo: Cargo):
    return create("cargo", cargo)


def create(table, item):
    try:
        with storage.connection() as db:
            storage.insert(db, table, item)
    except sqlite3.IntegrityError as error:
        raise HTTPException(409, "This ID already exists.") from error
    return item


@app.put("/api/trucks/{item_id}")
def update_truck(item_id: str, truck: Truck):
    return update("trucks", item_id, truck)


@app.put("/api/cargo/{item_id}")
def update_cargo(item_id: str, cargo: Cargo):
    return update("cargo", item_id, cargo)


def update(table, item_id, item):
    if item_id != item.id:
        raise HTTPException(422, "IDs cannot be changed after creation.")
    with storage.connection() as db:
        if not db.execute(f"UPDATE {table} SET data = ? WHERE id = ?", (item.model_dump_json(), item_id)).rowcount:
            raise HTTPException(404, "Item not found.")
    return item


@app.delete("/api/{table}/{item_id}", status_code=204)
def delete(table: Table, item_id: str):
    with storage.connection() as db:
        if not db.execute(f"DELETE FROM {table} WHERE id = ?", (item_id,)).rowcount:
            raise HTTPException(404, "Item not found.")


@app.post("/api/optimize")
def run_optimization(request: OptimizationRequest):
    with storage.connection() as db:
        trucks = {truck.id: truck for truck in storage.get_all(db, "trucks")}
        cargo = storage.get_all(db, "cargo") if request.dataset == "inventory" else samples(request.dataset)
    if request.truck_id not in trucks:
        raise HTTPException(404, "Truck not found.")
    by_id = {package.id: package for package in cargo}
    ids = list(dict.fromkeys(request.cargo_ids))
    if any(package_id not in by_id for package_id in ids):
        raise HTTPException(404, "Some selected cargo IDs are no longer available.")
    truck = trucks[request.truck_id]
    return {"truck": truck, "results": optimize(truck, [by_id[package_id] for package_id in ids])}
