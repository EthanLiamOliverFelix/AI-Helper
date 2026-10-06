def summarize_nonnegative(values, threshold=0):
    kept = []
    for value in values:
        if value >= threshold:
            kept.append(value)
    return {"values": kept, "count": len(kept), "total": sum(kept)}
