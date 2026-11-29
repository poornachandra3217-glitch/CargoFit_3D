
# CargoFit 3D

A local Design and Analysis of Algorithms project for selecting and placing profitable truck cargo. It uses React, Vite, Tailwind CSS, Three.js, Chart.js, FastAPI and SQLite.

## Run on Windows

Install Python 3.11 or newer and Node.js 22.12 or newer (Node.js 22 or 24 LTS recommended). Extract this ZIP, open the `CargoFit3D` folder and open two PowerShell windows there.

**Window 1 — API and database**

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

The API initializes SQLite and loads the starting data when a database is first created. To initialize it explicitly, run `.\.venv\Scripts\python.exe -m backend.database` from the project folder. The SQLite file is `backend/cargofit.sqlite3`. Set the optional `CARGOFIT_DB` environment variable before starting the API to use another database file.

**Window 2 — frontend**

```powershell
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173** in a WebGL-capable browser. Keep both terminals running. The FastAPI interactive documentation is at **http://127.0.0.1:8000/docs**. Python and npm packages need an internet connection during installation. The app runs locally after installation.

## Demo workflow

1. Open Optimization Studio. Select City Freight 600 (6 m × 2.5 m × 2 m, 5,000 kg).
2. Keep the default 30-package inventory selected and choose **Run comparison**.
3. View packed profit, load count, payload and volume use, remaining capacity and measured runtime.
4. Choose a method under **Load plan**. Rotate, zoom or choose a fixed camera view. Turn on labels and move the loading slider. The manifest lists package dimensions after rotation and coordinates in metres, with Z up.
5. Inspect rejected packages, including C007, the oversized beam, and C018, the overweight press.
6. Switch to the 50- and 100-package benchmarks to compare runs on larger manifests. Benchmark datasets stay separate from editable inventory.

Truck and cargo IDs start with a letter or number and may also contain underscores, dots or hyphens. The Cargo screen can rank the manifest with merge sort, including an efficiency ranking based on a selected truck. CSV import creates new packages and rolls back the entire batch if a row is invalid or an ID already exists. Use the header in `datasets/cargo_30.csv`, assign unused IDs, use metres and kilograms, enter profit in rupees, and use 1/0 or true/false for rotation and stackability. A comparison accepts up to 200 selected packages.

## Algorithms and modeling

- **FCFS.** Try cargo in manifest order.
- **Merge sort.** Recursively split and stably merge a list using a caller-supplied key. The optimizer uses efficiency and volume keys. Profit and weight can also be supplied as keys.
- **Greedy.** Sort descending by profit divided by the sum of the package's payload and volume fractions. Try each candidate in that order under the same placement rules as FCFS.
- **Two-dimensional 0/1 knapsack.** Fill a table of best profit by weight and volume. Traverse indices downwards for each package to avoid reuse. A bit mask reconstructs the selected subset. Round costs up and capacities down, using at most 100 weight steps and 120 volume steps. Time is O(nWV), with O(WV) table entries and up to n bits per choice mask.
- **3D packing.** Try axis-aligned rotations at candidate corners, starting at floor level. Check payload, remaining volume, boundaries, collision and support. An elevated package must sit entirely on a single stackable package. DP tries its modeled selection by decreasing volume, then tries remaining packages in Greedy order.

Reported profit sums placed packages. DP modeled profit is exact for the discretized two-capacity model, which omits geometry. Final DP + 3D profit may be lower after packing failures or higher after adding alternatives outside the rounded model. Each measured runtime includes ranking or DP and packing, excluding API transmission and rendering. Use repeated runs for timing comparisons.

The educational prototype models rectangular packages, rotations and simple support. Commercial loading also requires support strength, axle weights, load restraint and unloading sequence.

## Verification commands

From the project folder:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
cd frontend
npm run build
```

## Project layout

- `backend/main.py` exposes inventory, import, sample and optimization endpoints.
- `backend/database.py` initializes and seeds SQLite.
- `backend/algorithms/` contains the four manually implemented algorithms.
- `backend/tests/` covers selection, geometry, sample data, API operations and CSV rollback.
- `frontend/src/` contains the dashboard, inventory screens, comparison and Three.js viewer.
- `datasets/` contains the three trucks and the synthetic 30-, 50- and 100-package manifests.
