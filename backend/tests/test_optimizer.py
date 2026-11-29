import itertools
import unittest

from backend.algorithms.knapsack import ceil_div, select_packages
from backend.algorithms.merge_sort import merge_sort
from backend.algorithms.packing import pack
from backend.database import sample
from backend.models import Cargo, Truck
from backend.optimizer import optimize


def cargo(id, size, weight=1, profit=1, rotation=False, stackable=True):
    return Cargo(id=id, name=id, length_m=size[0], width_m=size[1], height_m=size[2],
                 weight_kg=weight, profit_inr=profit, rotation=rotation, stackable=stackable)


class OptimizerTests(unittest.TestCase):
    def test_stable_merge_sort(self):
        items = [("a", 3), ("b", 2), ("c", 3), ("d", 1)]
        self.assertEqual(merge_sort(items, key=lambda row: row[1], descending=True),
                         [("a", 3), ("c", 3), ("b", 2), ("d", 1)])
        self.assertEqual(merge_sort([], key=str), [])
        self.assertEqual([value for _, value in merge_sort(items, key=lambda row: row[1])], [1, 2, 3, 3])

    def test_knapsack_matches_exhaustive_subsets(self):
        items = [
            cargo("A", (1, 1, 1), 4, 8),
            cargo("B", (1, 1, 2), 3, 9),
            cargo("C", (1, 1, 2), 2, 4),
            cargo("D", (1, 1, 1), 2, 6),
            cargo("E", (1, 1, 4), 1, 11),
        ]
        capacity, volume = 5000, 4 * 10**9
        chosen, info = select_packages(items, capacity, volume)
        wu, vu = ceil_div(capacity, 100), ceil_div(volume, 120)
        feasible = [
            sum(p.profit for p in subset) for size in range(len(items) + 1)
            for subset in itertools.combinations(items, size)
            if sum(ceil_div(p.weight, wu) for p in subset) <= capacity // wu
            and sum(ceil_div(p.volume, vu) for p in subset) <= volume // vu
        ]
        self.assertEqual(sum(p.profit for p in chosen), max(feasible))
        self.assertEqual(info["modeled_profit"], max(feasible) / 100)

    def test_rotations_and_nonstackable_support(self):
        rotate = cargo("rot", (2, 1, 1), rotation=True)
        stay = cargo("stay", (2, 1, 1))
        placed, rejected, *_ = pack([stay, rotate], (1000, 2000, 1000), 5000)
        self.assertEqual(placed[0].size, (1000, 2000, 1000))
        self.assertEqual(rejected[0]["id"], "stay")
        top = cargo("top", (1, 1, 1))
        rigid = cargo("rigid", (1, 1, 1), stackable=True)
        fragile = cargo("fragile", (1, 1, 1), stackable=False)
        self.assertEqual(len(pack([fragile, top], (1000, 1000, 2000), 10000)[0]), 1)
        self.assertEqual(pack([rigid, top], (1000, 1000, 2000), 10000)[0][1].origin[2], 1000)

    def test_dp_packing_tries_alternatives(self):
        truck = Truck(id="T", name="Test", length_m=2, width_m=2, height_m=2, payload_kg=10)
        invalid = cargo("long", (3, 1, 1), 9, 100)
        alternative = cargo("alt", (1, 1, 1), 2, 5)
        result = optimize(truck, [invalid, alternative])[2]
        self.assertEqual(result["modeled_ids"], ["long"])
        self.assertEqual(result["modeled_profit"], 100)
        self.assertEqual(result["profit"], 5)
        self.assertEqual(result["placed"][0]["id"], "alt")

    def test_geometric_invariants_on_all_demo_datasets(self):
        truck = sample("trucks.csv", Truck)[0]
        for count in (30, 50, 100):
            items = sample(f"cargo_{count}.csv", Cargo)
            for result in optimize(truck, items):
                with self.subTest(count=count, method=result["method"]):
                    placed = result["placed"]
                    self.assertEqual(len(placed) + len(result["rejected"]), count)
                    ids = [p["id"] for p in placed + result["rejected"]]
                    self.assertEqual(set(ids), {p.id for p in items})
                    self.assertLessEqual(sum(float(p["weight_kg"]) for p in placed), float(truck.payload_kg))
                    self.assertAlmostEqual(sum(float(p["profit_inr"]) for p in placed), result["profit"])
                    boxes = []
                    for p in placed:
                        start = tuple(round(v * 1000) for v in p["origin"])
                        end = tuple(s + round(d * 1000) for s, d in zip(start, p["size"]))
                        self.assertTrue(all(0 <= a < b <= c for a, b, c in zip(start, end, truck.size)))
                        self.assertFalse(any(all(start[i] < other_end[i] and other_start[i] < end[i]
                                                 for i in range(3)) for other_start, other_end, _ in boxes))
                        if start[2]:
                            self.assertTrue(any(
                                stackable and other_end[2] == start[2] and
                                all(other_start[i] <= start[i] and end[i] <= other_end[i] for i in (0, 1))
                                for other_start, other_end, stackable in boxes
                            ))
                        boxes.append((start, end, p["stackable"]))
                    self.assertGreaterEqual(result["remaining_m3"], 0)
                    self.assertGreater(result["time_ms"], 0)
