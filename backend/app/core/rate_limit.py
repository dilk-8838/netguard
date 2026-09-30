import time
from collections import defaultdict, deque


# endpoint prefix -> (maximum requests, time window in seconds)
RATE_LIMITS = {
    ("POST", "/api/auth/login"): (10, 60),
    ("POST", "/api/auth/register"): (10, 60),
    ("POST", "/api/configurations/upload"): (20, 60),
    ("POST", "/api/configurations/bulk-upload"): (8, 60),
    ("POST", "/api/scan-batches"): (10, 60),
    ("POST", "/api/scans"): (20, 60),
    ("POST", "/api/simulator"): (20, 60),
    ("GET", "/api/scans/"): (30, 60),
    ("GET", "/api/scan-batches/"): (30, 60),
    ("GET", "/api/ai/providers"): (30, 60),
}


_request_history = defaultdict(deque)


def get_rate_limit_rule(method: str, path: str):
    for (allowed_method, path_prefix), rule in RATE_LIMITS.items():
        if method == allowed_method and path.startswith(path_prefix):
            return rule

    return None


def is_rate_limited(
    client_id: str,
    method: str,
    path: str
) -> tuple[bool, int]:
    rule = get_rate_limit_rule(method, path)

    if rule is None:
        return False, 0

    max_requests, window_seconds = rule

    key = f"{client_id}:{method}:{path.split('?')[0]}"
    now = time.monotonic()

    timestamps = _request_history[key]

    while timestamps and now - timestamps[0] >= window_seconds:
        timestamps.popleft()

    if len(timestamps) >= max_requests:
        retry_after = int(
            max(1, window_seconds - (now - timestamps[0]))
        )
        return True, retry_after

    timestamps.append(now)

    return False, 0