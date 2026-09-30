from dataclasses import dataclass
from typing import Callable

from app.scanner.normalizer import normalize_cisco
from app.scanner.parser import parse_cisco_config
from app.scanner.vendor_parsers import (
    normalize_generic,
    parse_fortinet_config,
    parse_juniper_config,
    parse_palo_alto_config,
)


@dataclass(frozen=True)
class VendorAdapter:
    parse: Callable[[str], dict]
    normalize: Callable[[dict], dict]


VENDOR_ADAPTERS: dict[str, VendorAdapter] = {
    "Cisco": VendorAdapter(
        parse=parse_cisco_config,
        normalize=normalize_cisco,
    ),
    "Fortinet": VendorAdapter(
        parse=parse_fortinet_config,
        normalize=normalize_generic,
    ),
    "Juniper": VendorAdapter(
        parse=parse_juniper_config,
        normalize=normalize_generic,
    ),
    "Palo Alto": VendorAdapter(
        parse=parse_palo_alto_config,
        normalize=normalize_generic,
    ),
}


def get_vendor_adapter(vendor: str) -> VendorAdapter | None:
    return VENDOR_ADAPTERS.get(vendor)
