def ceil_div(value, unit):
    return (value + unit - 1) // unit


def select_packages(packages, payload, volume):
    """Solve the discretized model exactly using a descending 0/1 update.

    A bit mask stores the chosen subset for each reachable objective value.
    Rounding each cost upward and capacities downward preserves feasibility.
    """
    weight_unit = ceil_div(payload, 100)
    volume_unit = ceil_div(volume, 120)
    weight_limit = payload // weight_unit
    volume_limit = volume // volume_unit
    profits = [[0] * (volume_limit + 1) for _ in range(weight_limit + 1)]
    choices = [[0] * (volume_limit + 1) for _ in range(weight_limit + 1)]
    for index, package in enumerate(packages):
        w = ceil_div(package.weight, weight_unit)
        v = ceil_div(package.volume, volume_unit)
        for weight in range(weight_limit, w - 1, -1):
            for space in range(volume_limit, v - 1, -1):
                include = profits[weight - w][space - v] + package.profit
                if include > profits[weight][space]:
                    profits[weight][space] = include
                    choices[weight][space] = choices[weight - w][space - v] | (1 << index)
    mask = choices[weight_limit][volume_limit]
    return [p for i, p in enumerate(packages) if mask & (1 << i)], {
        "modeled_profit": profits[weight_limit][volume_limit] / 100,
        "weight_unit_kg": weight_unit / 1000,
        "volume_unit_m3": volume_unit / 10**9,
    }
