from .merge_sort import merge_sort


def rank_by_efficiency(packages, payload, volume):
    # Multiplying the denominator by payload*volume leaves ranking unchanged.
    return merge_sort(
        packages,
        key=lambda p: p.profit / (p.weight * volume + p.volume * payload),
        descending=True,
    )
