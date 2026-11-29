from time import perf_counter

from .algorithms.greedy import rank_by_efficiency
from .algorithms.knapsack import select_packages
from .algorithms.merge_sort import merge_sort
from .algorithms.packing import pack


def optimize(truck, packages):
    results = []
    for method in ("FCFS", "Greedy", "DP + 3D"):
        started = perf_counter()
        model = {}
        if method == "FCFS":
            order = packages
        elif method == "Greedy":
            order = rank_by_efficiency(packages, truck.payload, truck.volume)
        else:
            selected, model = select_packages(packages, truck.payload, truck.volume)
            selected_ids = {p.id for p in selected}
            alternatives = [p for p in packages if p.id not in selected_ids]
            order = merge_sort(selected, key=lambda p: p.volume, descending=True)
            order += rank_by_efficiency(alternatives, truck.payload, truck.volume)
            model["modeled_ids"] = [p.id for p in selected]
        placed, rejected, weight, volume = pack(order, truck.size, truck.payload)
        elapsed = (perf_counter() - started) * 1000
        results.append({
            "method": method,
            "profit": sum(p.package.profit for p in placed) / 100,
            "count": len(placed),
            "weight_kg": weight / 1000,
            "volume_m3": volume / 10**9,
            "remaining_kg": (truck.payload - weight) / 1000,
            "remaining_m3": (truck.volume - volume) / 10**9,
            "weight_pct": weight / truck.payload * 100,
            "volume_pct": volume / truck.volume * 100,
            "time_ms": elapsed,
            "placed": [{
                **p.package.model_dump(mode="json"),
                "origin": [v / 1000 for v in p.origin],
                "size": [v / 1000 for v in p.size],
            } for p in placed],
            "rejected": rejected,
            **model,
        })
    return results
