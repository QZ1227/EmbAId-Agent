import re


def parse_version(text: str) -> tuple[int, ...] | None:
    match = re.search(r"(?<!\d)(\d+(?:\.\d+){0,3})", text)
    if not match:
        return None
    try:
        return tuple(int(part) for part in match.group(1).split("."))
    except ValueError:
        return None


def at_least(detected: str, required: str) -> bool | None:
    actual, minimum = parse_version(detected), parse_version(required)
    if actual is None or minimum is None:
        return None
    if is_prerelease(detected):
        return False
    width = max(len(actual), len(minimum))
    return actual + (0,) * (width - len(actual)) >= minimum + (0,) * (
        width - len(minimum)
    )


def is_prerelease(text: str) -> bool:
    match = re.search(r"(?<!\d)\d+(?:\.\d+){0,3}([^\s]*)", text)
    suffix = match.group(1).split("+", maxsplit=1)[0] if match else ""
    return bool(
        suffix
        and (
            suffix.startswith("-")
            or re.search(
                r"(?:a|b|rc|dev|alpha|beta|pre|preview)", suffix, re.IGNORECASE
            )
        )
    )
