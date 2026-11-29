def merge_sort(items, key, descending=False):
    """Stable recursive merge sort with a caller-provided ranking key."""
    if len(items) <= 1:
        return list(items)
    middle = len(items) // 2
    left = merge_sort(items[:middle], key, descending)
    right = merge_sort(items[middle:], key, descending)
    merged = []
    i = j = 0
    while i < len(left) and j < len(right):
        a, b = key(left[i]), key(right[j])
        if (a >= b if descending else a <= b):
            merged.append(left[i])
            i += 1
        else:
            merged.append(right[j])
            j += 1
    return merged + left[i:] + right[j:]
