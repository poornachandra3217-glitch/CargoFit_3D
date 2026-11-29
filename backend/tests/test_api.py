import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.main import app


class ApiTests(unittest.TestCase):
    def setUp(self):
        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict("os.environ", {"CARGOFIT_DB": str(Path(folder) / "test.sqlite3")}))
        self.client = self.enterContext(TestClient(app))

    def test_crud_and_persistence(self):
        client = self.client
        cargo = client.get("/api/inventory").json()["cargo"]
        self.assertEqual(len(cargo), 30)
        row = {**cargo[0], "id": "LOCAL", "name": "Temporary crate"}
        self.assertEqual(client.post("/api/cargo", json=row).status_code, 201)
        self.assertEqual(client.post("/api/cargo", json=row).status_code, 409)
        row["name"] = "Edited crate"
        self.assertEqual(client.put("/api/cargo/LOCAL", json=row).status_code, 200)
        self.assertEqual(client.get("/api/inventory").json()["cargo"][-1]["name"], "Edited crate")
        self.assertEqual(client.delete("/api/cargo/LOCAL").status_code, 204)
        self.assertEqual(client.delete("/api/cargo/LOCAL").status_code, 404)

    def test_csv_is_atomic(self):
        header = "id,name,length_m,width_m,height_m,weight_kg,profit_inr,rotation,stackable\n"
        good = "NEW,New crate,1,1,1,5,100,true,false\n"
        duplicate = "C001,Duplicate,1,1,1,5,100,true,true\n"
        response = self.client.post("/api/import", json={"csv_text": header + good + duplicate})
        self.assertEqual(response.status_code, 409)
        self.assertEqual(len(self.client.get("/api/inventory").json()["cargo"]), 30)
        self.assertEqual(self.client.post("/api/import", json={"csv_text": header + good}).status_code, 201)

    def test_demo_api_and_stale_selection(self):
        self.assertEqual(len(self.client.get("/api/samples/100").json()), 100)
        self.assertEqual(self.client.post("/api/optimize", json={
            "truck_id": "T01", "cargo_ids": ["missing"],
        }).status_code, 404)
        response = self.client.post("/api/optimize", json={
            "truck_id": "T01", "cargo_ids": ["C001", "C007", "C001", "C018"],
        })
        self.assertEqual(response.status_code, 200)
        for result in response.json()["results"]:
            self.assertEqual(result["count"], 1)
            self.assertEqual({row["id"] for row in result["rejected"]}, {"C007", "C018"})
