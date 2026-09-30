import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Clipboard, ShieldAlert } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { FindingRecord, ScanRecord } from '../../api/types';
import { displayValue, ErrorState, LoadingState, PageHeader, Panel, SeverityBadge } from '../../components/ui';

interface RunbookStep { title: string; where: string; instruction: string; command: string; caution: string; expected: string }
interface Runbook { steps: RunbookStep[] }

const simulatorFinish: RunbookStep = {
  title: 'Validate the change before applying it',
  where: 'NetGuard Configuration Simulator',
  instruction: 'Use a copy of the complete configuration to compare the deterministic baseline and simulated results. Review all score and finding changes before any operator-approved device change.',
  command: 'No device command — use the Configuration Simulator.',
  caution: 'Simulation does not apply, roll back or automatically deploy configuration to a device.',
  expected: 'The simulator returns baseline and simulated findings and the configuration diff.',
};

const runbooks: Record<string, Runbook> = {
  'TELNET-001': { steps: [
    { title: 'Confirm an alternate management path', where: 'Cisco device CLI', instruction: 'Verify that console or SSH access is available before changing VTY transports.', command: 'show ip ssh', caution: 'Do not restrict VTY access until a working alternate path is confirmed; the change can lock out remote operators.', expected: 'An approved alternate path is available and SSH readiness is understood.' },
    { title: 'Verify the approved local operator account', where: 'Cisco device CLI', instruction: 'Confirm <ADMIN_USER> is an approved local operator and authentication material is handled through your normal secret-management process.', command: 'show running-config | include ^username', caution: 'Do not paste a real password or secret into NetGuard, chat, tickets or shell history.', expected: 'A permitted local account exists before local VTY authentication is selected.' },
    { title: 'Restrict VTY transport to SSH', where: 'Cisco device CLI', instruction: 'After verifying SSH and the local account, apply the reviewed template to the VTY lines in the device change window.', command: 'configure terminal\nline vty 0 4\nlogin local\ntransport input ssh\nend', caution: 'Confirm the device uses the expected VTY range and that SSH access works first. Do not apply during an unapproved production window.', expected: 'VTY access accepts SSH only for the configured lines.' },
    { title: 'Verify the VTY configuration', where: 'Cisco device CLI', instruction: 'Inspect the effective VTY settings and test access from the approved management host.', command: 'show running-config | section line vty', caution: 'Keep the existing console session open until the separate SSH session is verified.', expected: 'The VTY section no longer permits Telnet and the approved SSH session succeeds.' },
    simulatorFinish,
  ] },
  'SSH-001': { steps: [
    { title: 'Inspect SSH prerequisites', where: 'Cisco device CLI', instruction: 'Review current SSH status, domain name and key status before enabling the service.', command: 'show ip ssh\nshow running-config | include ^ip domain-name', caution: 'Do not overwrite an approved domain or regenerate existing production keys without change approval.', expected: 'Prerequisites and current state are documented.' },
    { title: 'Confirm key-generation values', where: 'Change record', instruction: 'Use the organization-approved domain and RSA key size for this platform.', command: 'ip domain-name <DOMAIN_NAME>\ncrypto key generate rsa modulus <RSA_KEY_SIZE>', caution: 'Replace placeholders only in the device CLI; do not include secrets in NetGuard. Confirm supported key size and change-window impact for the specific device.', expected: 'Approved values are ready for a reviewed change.' },
    { title: 'Enable SSH version 2', where: 'Cisco device CLI', instruction: 'Apply the platform-approved SSH template after prerequisites have been validated.', command: 'configure terminal\nip ssh version 2\nend', caution: 'Keep current access open and confirm authentication policy before changing management access.', expected: 'SSH version 2 is enabled.' },
    { title: 'Verify SSH service state', where: 'Cisco device CLI', instruction: 'Check the effective SSH state and test an approved management connection.', command: 'show ip ssh', caution: 'Do not close the existing session until a new SSH connection has been verified.', expected: 'SSH is available using the approved protocol and management path.' },
    simulatorFinish,
  ] },
  'HTTP-001': { steps: [
    { title: 'Confirm HTTP is not a required management path', where: 'Change record', instruction: 'Identify any approved dependency on the device HTTP management service before disabling it.', command: 'show running-config | include ^ip http', caution: 'Disabling HTTP can affect management integrations. Secure HTTP is a separate service; do not disable it unless it is separately in scope.', expected: 'The owner confirms that plain HTTP management can be disabled.' },
    { title: 'Review the exact affected service', where: 'Cisco device CLI', instruction: 'Match the deterministic finding evidence to the configuration line and confirm the change target.', command: 'show running-config | include ^ip http server', caution: 'Do not remove other services based only on a broad match; check evidence and the approved change record.', expected: 'The plain HTTP server setting is the intended target.' },
    { title: 'Disable plain HTTP management', where: 'Cisco device CLI', instruction: 'Apply only the reviewed command for the confirmed target.', command: 'configure terminal\nno ip http server\nend', caution: 'Production-impacting management changes require an approved window and an alternative access path.', expected: 'Plain HTTP management is disabled on the device.' },
    { title: 'Verify the service state', where: 'Cisco device CLI', instruction: 'Confirm the resulting configuration and verify that required secure management remains available.', command: 'show running-config | include ^ip http', caution: 'Do not infer HTTPS status from the absence of the plain HTTP command.', expected: 'The reported plain HTTP setting is no longer enabled.' },
    simulatorFinish,
  ] },
  'AUTH-001': { steps: [
    { title: 'Review current password handling', where: 'Cisco device CLI', instruction: 'Confirm the finding evidence and check the device configuration before making a change.', command: 'show running-config | include ^service password-encryption', caution: 'This setting is obfuscation for supported clear-text configuration values, not a replacement for strong secrets or a cryptographic password vault.', expected: 'The current setting is understood.' },
    { title: 'Confirm the change scope', where: 'Change record', instruction: 'Check whether dependent operations expect the current configuration representation.', command: 'No device command — review the approved change record.', caution: 'Coordinate configuration collection and backup handling with the device owner.', expected: 'The change is approved for the device and environment.' },
    { title: 'Enable password encryption', where: 'Cisco device CLI', instruction: 'Apply the standard global setting only after approval.', command: 'configure terminal\nservice password-encryption\nend', caution: 'This does not upgrade existing type 7 values to a strong secret format.', expected: 'The configuration includes the approved password-encryption setting.' },
    { title: 'Verify the setting', where: 'Cisco device CLI', instruction: 'Inspect the resulting global configuration and retain the approved evidence.', command: 'show running-config | include ^service password-encryption', caution: 'Protect configuration output as sensitive operational information.', expected: 'The deterministic rule no longer reports the setting disabled.' },
    simulatorFinish,
  ] },
  'AUTH-002': { steps: [
    { title: 'Confirm the approved operator account', where: 'Change record', instruction: 'Select <ADMIN_USER> and provision <STRONG_SECRET> only through the organization-approved secret workflow.', command: 'No device command — confirm <ADMIN_USER> and <STRONG_SECRET> through approved channels.', caution: 'Never paste the actual secret into NetGuard, chat, screenshots, tickets or shell history.', expected: 'The account and secret are approved and available to the authorized operator.' },
    { title: 'Confirm the management access path', where: 'Cisco device CLI', instruction: 'Verify the current VTY lines and a working alternate access session.', command: 'show running-config | section line vty', caution: 'VTY changes can lock out administrators. Keep console or an existing verified session open.', expected: 'The exact VTY range is confirmed.' },
    { title: 'Enable local VTY authentication', where: 'Cisco device CLI', instruction: 'Apply the template only after verifying the local account and access path.', command: 'configure terminal\nline vty 0 4\nlogin local\nend', caution: 'Do not apply if the device uses a different VTY range or the approved account is not usable.', expected: 'The selected VTY lines require local authentication.' },
    { title: 'Verify authentication and access', where: 'Cisco device CLI', instruction: 'Inspect the VTY settings and test an approved session before ending the current one.', command: 'show running-config | section line vty', caution: 'Do not close the fallback session until successful authentication is confirmed.', expected: 'VTY lines reference local login and approved operator access works.' },
    simulatorFinish,
  ] },
  'AUTH-003': { steps: [
    { title: 'Select a strong enable secret', where: 'Approved secret-management workflow', instruction: 'Prepare <STRONG_SECRET> according to the organization’s secret policy; enter the real value only at the device CLI.', command: 'No device command — obtain <STRONG_SECRET> through approved channels.', caution: 'Never paste the actual secret into NetGuard, chat, tickets, screenshots or shell history.', expected: 'An authorized operator has the secret through an approved channel.' },
    { title: 'Confirm device and access context', where: 'Change record', instruction: 'Confirm the target device, privilege model and planned change window.', command: 'No device command — review the approved change record.', caution: 'Avoid changing privilege access during an unapproved production window.', expected: 'Target and change scope are approved.' },
    { title: 'Configure the enable secret', where: 'Cisco device CLI', instruction: 'Apply the placeholder template, replacing it only within the secured device session.', command: 'configure terminal\nenable secret <STRONG_SECRET>\nend', caution: 'Do not store the substituted secret in NetGuard or a transcript. Verify that the CLI accepts the platform’s configured secret format.', expected: 'The device has an enable secret configured.' },
    { title: 'Verify configuration safely', where: 'Cisco device CLI', instruction: 'Confirm presence without copying secret-bearing configuration into an unapproved system.', command: 'show running-config | include ^enable secret', caution: 'Treat command output as sensitive and redact before sharing.', expected: 'An enable-secret configuration line is present.' },
    simulatorFinish,
  ] },
  'LOG-001': { steps: [
    { title: 'Confirm the logging state', where: 'Cisco device CLI', instruction: 'Review the finding evidence and current global logging configuration.', command: 'show running-config | include ^no logging on|^logging on', caution: 'Keep required local or remote logging available for incident response.', expected: 'The disabled setting is confirmed.' },
    { title: 'Confirm the monitoring requirement', where: 'Change record', instruction: 'Check the organization’s logging policy and expected destinations before enabling.', command: 'No device command — confirm logging requirements.', caution: 'If a remote destination is required, use the approved <SYSLOG_SERVER_IP>; do not guess an address.', expected: 'The logging scope and destination are approved.' },
    { title: 'Enable system logging', where: 'Cisco device CLI', instruction: 'Apply the reviewed global logging template.', command: 'configure terminal\nlogging on\nend', caution: 'Confirm expected log volume and monitoring coverage with the device owner.', expected: 'The system logging service is enabled.' },
    { title: 'Verify logging configuration', where: 'Cisco device CLI', instruction: 'Inspect the effective logging configuration and verify events reach the approved destination if one is required.', command: 'show logging', caution: 'Protect operational logs and destination details as sensitive information.', expected: 'Logging is active and observable according to policy.' },
    simulatorFinish,
  ] },
  'LOG-002': { steps: [
    { title: 'Confirm the required syslog destination', where: 'Change record', instruction: 'Obtain the approved <SYSLOG_SERVER_IP> and any required severity settings from the network operations owner.', command: 'No device command — confirm <SYSLOG_SERVER_IP> through approved channels.', caution: 'Do not invent or use a guessed logging destination.', expected: 'An approved reachable syslog destination is documented.' },
    { title: 'Review current logging configuration', where: 'Cisco device CLI', instruction: 'Check existing destinations to avoid duplicating or overwriting approved settings.', command: 'show running-config | include ^logging host', caution: 'Coordinate changes where a central logging service is already configured.', expected: 'Current destinations and policy are understood.' },
    { title: 'Configure the approved destination', where: 'Cisco device CLI', instruction: 'Apply only the approved destination template.', command: 'configure terminal\nlogging host <SYSLOG_SERVER_IP>\nend', caution: 'Replace the placeholder only in the secured device session. Confirm routing and firewall policy with the owner.', expected: 'The configured destination matches the approved syslog host.' },
    { title: 'Verify log delivery', where: 'Cisco device CLI and approved logging console', instruction: 'Check the device logging state and confirm receipt at the approved collector.', command: 'show logging', caution: 'Do not expose log contents or internal addresses outside approved operations channels.', expected: 'The destination is configured and expected events are received.' },
    simulatorFinish,
  ] },
  'CDP-001': { steps: [
    { title: 'Identify the affected interface', where: 'Cisco device CLI', instruction: 'Use the finding evidence to populate <INTERFACE_NAME>; confirm its role and neighbor-discovery requirement.', command: 'show running-config interface <INTERFACE_NAME>', caution: 'Do not apply an interface command to an unverified or shared uplink.', expected: 'The interface and operational purpose are confirmed.' },
    { title: 'Review neighbor-discovery dependency', where: 'Change record', instruction: 'Confirm whether CDP is required by voice, topology, or troubleshooting workflows on this interface.', command: 'show cdp neighbors interface <INTERFACE_NAME>', caution: 'Disabling CDP can affect dependent discovery and operations.', expected: 'The interface owner approves disabling CDP for this target.' },
    { title: 'Disable CDP on the target interface', where: 'Cisco device CLI', instruction: 'Apply the reviewed interface-scoped template only.', command: 'configure terminal\ninterface <INTERFACE_NAME>\nno cdp enable\nend', caution: 'Keep the change scoped to the confirmed interface; broad/global changes are outside this runbook.', expected: 'CDP is disabled on the selected interface.' },
    { title: 'Verify interface-scoped state', where: 'Cisco device CLI', instruction: 'Inspect the interface configuration and confirm dependent functions remain healthy.', command: 'show running-config interface <INTERFACE_NAME>', caution: 'Coordinate with the network owner if the interface carries critical services.', expected: 'The target interface no longer enables CDP.' },
    simulatorFinish,
  ] },
  'INT-001': { steps: [
    { title: 'Confirm the interface should be active', where: 'Change record', instruction: 'Use evidence to identify <INTERFACE_NAME> and verify it is intended to carry production traffic.', command: 'show running-config interface <INTERFACE_NAME>', caution: 'An administratively disabled interface may be intentionally disabled. Never enable it without owner approval.', expected: 'The interface owner confirms the port should be active.' },
    { title: 'Inspect current operational state', where: 'Cisco device CLI', instruction: 'Check status, cabling and connected endpoint before changing administrative state.', command: 'show interfaces <INTERFACE_NAME> status', caution: 'Enabling a port may expose a network segment or interrupt a planned isolation.', expected: 'Physical and security context are confirmed.' },
    { title: 'Enable the approved interface', where: 'Cisco device CLI', instruction: 'Apply the interface-scoped command only in the approved change window.', command: 'configure terminal\ninterface <INTERFACE_NAME>\nno shutdown\nend', caution: 'This is production-impacting. Confirm authorization, VLAN/ACL posture and endpoint identity first.', expected: 'The interface is administratively enabled.' },
    { title: 'Verify interface state', where: 'Cisco device CLI', instruction: 'Check resulting link state and service health with the owner.', command: 'show interfaces <INTERFACE_NAME> status', caution: 'If unexpected traffic or instability appears, use the approved change procedure; NetGuard does not perform rollback.', expected: 'The link state matches the authorized design.' },
    simulatorFinish,
  ] },
  'INT-002': { steps: [
    { title: 'Confirm the interface requires an IP address', where: 'Change record', instruction: 'Use evidence to identify <INTERFACE_NAME> and verify it is a routed interface or approved management interface.', command: 'show running-config interface <INTERFACE_NAME>', caution: 'Layer-2 switchports commonly do not use an interface IP. Do not configure an IP unless the interface role and addressing plan require it.', expected: 'The interface role and address plan are approved.' },
    { title: 'Obtain approved addressing', where: 'IP address-management records', instruction: 'Confirm <INTERFACE_IP> and <SUBNET_MASK> from the authoritative addressing plan.', command: 'No device command — obtain <INTERFACE_IP> and <SUBNET_MASK> from approved records.', caution: 'Never guess an address or mask; duplicate addressing can disrupt production.', expected: 'The address and mask are reserved for this device/interface.' },
    { title: 'Configure the approved address', where: 'Cisco device CLI', instruction: 'Apply the reviewed interface-specific template only if the interface supports Layer 3 addressing.', command: 'configure terminal\ninterface <INTERFACE_NAME>\nip address <INTERFACE_IP> <SUBNET_MASK>\nend', caution: 'Changing an interface address may interrupt routing or management. Confirm dependencies and the approved change window.', expected: 'The approved address is configured on the intended interface.' },
    { title: 'Verify address and reachability', where: 'Cisco device CLI', instruction: 'Inspect the interface and perform only the approved reachability check.', command: 'show ip interface <INTERFACE_NAME>', caution: 'Validate routing and access controls before closing the maintenance session.', expected: 'The address and interface state match the approved plan.' },
    simulatorFinish,
  ] },
};

export function RemediationPage() {
  const { scanId = '', findingId = '' } = useParams();
  const [scan, setScan] = useState<ScanRecord | null>(null);
  const [finding, setFinding] = useState<FindingRecord | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(null);
    Promise.all([api.getScan(scanId), api.getFindings(scanId)]).then(([scanData, items]) => {
      if (!active) return;
      setScan(scanData);
      setFinding((Array.isArray(items) ? items : []).find((item) => item.finding_id === findingId) || null);
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Remediation context could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scanId, findingId]);

  const runbook = useMemo(() => scan?.vendor === 'Cisco' && finding?.rule_id ? runbooks[finding.rule_id] ?? null : null, [scan, finding]);
  const current = runbook?.steps[stepIndex];
  async function copyCommand() {
    if (!current) return;
    try { await navigator.clipboard.writeText(current.command); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setCopied(false); }
  }

  return <div className="page-stack remediation-page">
    <PageHeader eyebrow="GUIDED REMEDIATION" title="Deterministic Runbook" subtitle="Operator-reviewed Cisco guidance. Commands are not AI generated or applied automatically." />
    {loading && <LoadingState label="Loading scan and finding context…" />}
    {error && <ErrorState detail={error} />}
    {!loading && !error && !finding && <Panel><p className="muted-copy">The selected finding was not returned for this scan.</p></Panel>}
    {!loading && !error && finding && <>
      <Panel className="remediation-finding"><div className="finding-summary-top"><SeverityBadge severity={finding.severity} /><span className="rule-code">{displayValue(finding.rule_id)}</span></div><h2>{displayValue(finding.title, 'Finding title unavailable')}</h2><p className="scan-context-line">Scan #{displayValue(scan?.scan_number)} <span>·</span> {displayValue(scan?.device_name, 'Device name unavailable')}</p></Panel>
      {!runbook && <Panel className="runbook-unavailable"><ShieldAlert size={19} /><div><strong>{scan?.vendor && scan.vendor !== 'Cisco' ? 'Deterministic CLI runbooks are currently Cisco-only.' : 'No deterministic runbook is defined for this rule.'}</strong><p>Consult your organization’s approved operations procedure and the finding remediation guidance. No vendor command has been generated.</p></div></Panel>}
      {runbook && current && <>
        <div className="runbook-progress"><span>STEP {stepIndex + 1} OF {runbook.steps.length}</span><div>{runbook.steps.map((step, index) => <i key={step.title} className={index <= stepIndex ? 'done' : ''} />)}</div></div>
        <Panel className="runbook-step-card">
          <p className="eyebrow">STEP {String(stepIndex + 1).padStart(2, '0')}</p><h2>{current.title}</h2>
          <div className="runbook-section"><span className="detail-label">WHERE</span><p>{current.where}</p></div>
          <div className="runbook-section"><span className="detail-label">WHAT TO DO</span><p>{current.instruction}</p></div>
          <div className="runbook-section"><div className="command-heading"><span className="detail-label">COMMAND</span><button type="button" className="copy-command" onClick={() => void copyCommand()}><Clipboard size={14} /> {copied ? 'Copied' : 'Copy Command'}</button></div><pre className="command-box"><code>{current.command}</code></pre></div>
          <div className="caution-box"><span><ShieldAlert size={15} /> IMPORTANT</span><p>{current.caution}</p></div>
          <div className="expected-box"><span className="detail-label">EXPECTED RESULT</span><p>{current.expected}</p></div>
        </Panel>
        <div className="sticky-workflow-actions"><button type="button" className="button button-secondary" disabled={stepIndex === 0} onClick={() => setStepIndex((index) => Math.max(0, index - 1))}><ChevronLeft size={16} /> Previous</button>
          {stepIndex < runbook.steps.length - 1 ? <button type="button" className="button button-primary" onClick={() => setStepIndex((index) => Math.min(runbook.steps.length - 1, index + 1))}>Mark Complete &amp; Next <ChevronRight size={16} /></button> : <Link to="/simulator" className="button button-primary"><Check size={16} /> Test in Configuration Simulator</Link>}
        </div>
      </>}
    </>}
  </div>;
}
