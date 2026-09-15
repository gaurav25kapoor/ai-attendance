import os

import redis

def create_redis_client() -> redis.Redis:
    """Create the operational Redis client from environment-only configuration."""
    redis_url = os.getenv("REDIS_URL", "").strip()
    if redis_url:
        return redis.Redis.from_url(redis_url, decode_responses=False)

    return redis.Redis(
        host=os.getenv("REDIS_HOST", "localhost"),
        port=int(os.getenv("REDIS_PORT", "6379")),
        db=int(os.getenv("REDIS_DB", "0")),
        password=os.getenv("REDIS_PASSWORD") or None,
        decode_responses=False,
    )


redis_client = create_redis_client()
