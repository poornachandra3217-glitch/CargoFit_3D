from dataclasses import dataclass
from functools import cached_property
from itertools import permutations


@dataclass(frozen=True)
class Placement:
    package: object
    origin: tuple
    size: tuple

    @cached_property
    def end(self):
        return tuple(a + b for a, b in zip(self.origin, self.size))


def orientations(package):
    if package.rotation:
        return sorted(set(permutations(package.size)), key=lambda size: (size[2], size[:2]))
    return [package.size]


def overlaps(a, b):
    return all(a.origin[i] < b.end[i] and b.origin[i] < a.end[i] for i in range(3))


def supported(box, placed):
    x, y, z = box.origin
    if z == 0:
        return True
    end_x, end_y, _ = box.end
    return any(
        p.package.stackable and p.end[2] == z and
        p.origin[0] <= x and p.origin[1] <= y and end_x <= p.end[0] and end_y <= p.end[1]
        for p in placed
    )


def fit(package, truck_size, placed, candidates):
    rotations = orientations(package)
    for origin in sorted(candidates, key=lambda p: (p[2], p[1], p[0])):
        for size in rotations:
            box = Placement(package, origin, size)
            if any(a > b for a, b in zip(box.end, truck_size)):
                continue
            if supported(box, placed) and not any(overlaps(box, p) for p in placed):
                return box
    return None


def pack(order, truck_size, payload):
    placed, rejected = [], []
    weight = volume = 0
    length, width, height = truck_size
    truck_volume = length * width * height
    candidates = {(0, 0, 0)}
    for package in order:
        if package.weight > payload:
            reason = "Exceeds truck payload"
        elif not any(all(a <= b for a, b in zip(size, truck_size)) for size in orientations(package)):
            reason = "Dimensions exceed truck in every permitted orientation"
        elif weight + package.weight > payload:
            reason = "Insufficient remaining payload"
        elif volume + package.volume > truck_volume:
            reason = "Insufficient remaining volume"
        else:
            box = fit(package, truck_size, placed, candidates)
            if box:
                placed.append(box)
                weight += package.weight
                volume += package.volume
                x, y, z = box.origin
                right, back, top = box.end
                candidates.discard(box.origin)
                candidates.update({(right, y, z), (x, back, z), (right, back, z)})
                # Wall projections help find open floor strips beside wide loads.
                if z == 0:
                    candidates.update({(right, 0, 0), (0, back, 0)})
                if package.stackable:
                    candidates.add((x, y, top))
                continue
            reason = "No supported, collision-free position found"
        rejected.append({"id": package.id, "name": package.name, "reason": reason})
    return placed, rejected, weight, volume
