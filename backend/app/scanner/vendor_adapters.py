from dataclasses import dataclass
from typing import Callable

from app.scanner.normalizer import normalize_cisco
from app.scanner.parser import parse_cisco_config


@dataclass(frozen=True)
class VendorAdapter:
    parse: Callable[[str], dict]
    normalize: Callable[[dict], dict]


VENDOR_ADAPTERS: dict[str, VendorAdapter] = {
    "Cisco": VendorAdapter(
        parse=parse_cisco_config,
        normalize=normalize_cisco,
    ),
}


def get_vendor_adapter(vendor: str) -> VendorAdapter | None:
    return VENDOR_ADAPTERS.get(vendor)
