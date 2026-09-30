from app.scanner.applicability import control_applicability
from app.scanner.compliance import run_compliance_checks
from app.api.simulator import compare_findings
from app.scanner.bundle import split_configuration_bundle
from app.scanner.parser import parse_cisco_config
from app.scanner.vendor_parsers import (
    normalize_generic,
    parse_fortinet_config,
    parse_juniper_config,
    parse_palo_alto_config,
)


def test_explicit_bundle_split():
    text = """
===== NETGUARD DEVICE: r1 =====
hostname R1
!
===== NETGUARD DEVICE: r2 =====
hostname R2
!
"""
    parts = split_configuration_bundle(text)
    assert len(parts) == 2
    assert "hostname R1" in parts[0]
    assert "hostname R2" in parts[1]


def test_repeated_cisco_hostnames_split_bundle():
    text = "hostname R1\ninterface GigabitEthernet0/1\n!\nhostname R2\ninterface GigabitEthernet0/1\n!"
    parts = split_configuration_bundle(text)
    assert len(parts) == 2


def test_cisco_interface_state_is_unknown_without_explicit_shutdown_command():
    parsed = parse_cisco_config("hostname R1\ninterface GigabitEthernet0/1\n ip address 10.0.0.1 255.255.255.0\n!")
    assert parsed["interfaces"][0]["enabled"] is None


def test_fortinet_allowaccess_is_aggregated_across_interfaces():
    parsed = parse_fortinet_config("""
config system interface
 edit "wan1"
  set allowaccess ping ssh
 next
 edit "lan"
  set allowaccess ping http
 next
end
""")
    assert parsed["management"]["ssh"] is True
    assert parsed["management"]["telnet"] is False
    assert parsed["http_management"]["enabled"] is True


def test_juniper_management_services():
    parsed = parse_juniper_config("""
set system host-name edge-j01
set system services ssh
delete system services telnet
set system services web-management http
set system syslog host 10.0.0.10 any any
""")
    assert parsed["hostname"] == "edge-j01"
    assert parsed["management"]["ssh"] is True
    assert parsed["management"]["telnet"] is False
    assert parsed["http_management"]["enabled"] is True
    assert parsed["logging"]["enabled"] is True


def test_palo_alto_service_state():
    parsed = parse_palo_alto_config("""
set deviceconfig system hostname pa-01
set deviceconfig system service disable-ssh no
set deviceconfig system service disable-telnet yes
set deviceconfig system service disable-http yes
""")
    assert parsed["hostname"] == "pa-01"
    assert parsed["management"]["ssh"] is True
    assert parsed["management"]["telnet"] is False
    assert parsed["http_management"]["enabled"] is False


def test_policy_not_applicable_for_cisco_only_control_on_juniper():
    normalized = normalize_generic(parse_juniper_config("set system host-name j1\nset system services ssh"))
    status, _ = control_applicability("AUTH-003", normalized)
    assert status == "Not Applicable"


def test_policy_unknown_when_cross_vendor_state_is_not_observed():
    normalized = normalize_generic(parse_juniper_config("set system host-name j1"))
    status, _ = control_applicability("TELNET-001", normalized)
    assert status == "Unknown"


def test_juniper_interface_state_is_unknown_without_explicit_state():
    parsed = parse_juniper_config(
        "set interfaces ge-0/0/0 unit 0 family inet address 192.0.2.1/24"
    )
    assert parsed["interfaces"][0]["enabled"] is None


def test_juniper_interface_disable_is_explicit():
    parsed = parse_juniper_config(
        "set interfaces ge-0/0/0 disable\n"
        "set interfaces ge-0/0/0 unit 0 family inet address 192.0.2.1/24"
    )
    assert parsed["interfaces"][0]["enabled"] is False


def test_palo_alto_interface_state_is_unknown_without_disable_flag():
    parsed = parse_palo_alto_config(
        "set network interface ethernet ethernet1/1 layer3 ip 192.0.2.1/24"
    )
    assert parsed["interfaces"][0]["enabled"] is None


def test_fortinet_interface_evidence_is_recorded():
    parsed = parse_fortinet_config(
        'config system interface\n edit "wan1"\n  set ip 192.0.2.1 255.255.255.0\n  set status down\n next\nend'
    )
    assert parsed["interfaces"][0]["enabled"] is False
    assert "interface:wan1:state" in parsed["evidence"]



def test_fortinet_disabled_interface_uses_vendor_evidence():
    normalized = normalize_generic(parse_fortinet_config(
        'config system interface\n edit "wan1"\n  set status down\n next\nend'
    ))
    findings = run_compliance_checks(normalized)
    finding = next(item for item in findings if item["rule_id"] == "INT-001")
    assert "set status down" in finding["evidence"]
    assert "followed by shutdown" not in finding["evidence"]


def test_simulator_comparison_preserves_duplicate_rule_occurrences():
    baseline = [
        {"rule_id": "INT-001", "title": "Disabled", "severity": "Low", "evidence": "interface a down"},
        {"rule_id": "INT-001", "title": "Disabled", "severity": "Low", "evidence": "interface b down"},
    ]
    simulated = [
        {"rule_id": "INT-001", "title": "Disabled", "severity": "Low", "evidence": "interface b down"},
    ]
    resolved, new, unchanged = compare_findings(baseline, simulated)
    assert [item["evidence"] for item in resolved] == ["interface a down"]
    assert new == []
    assert [item["evidence"] for item in unchanged] == ["interface b down"]



def test_cisco_no_logging_on_is_explicitly_disabled():
    parsed = parse_cisco_config("hostname R1\nno logging on\n")
    assert parsed["logging"]["enabled"] is False
