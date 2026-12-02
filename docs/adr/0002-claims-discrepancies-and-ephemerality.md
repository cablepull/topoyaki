# ADR 0002: Claims instead of facts, discrepancies as objects, ephemeral assets in two tiers

- **Status:** Accepted. Not yet built.
- **Date:** 2026-12-02
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

No source should be presumed perfect. A configuration database is maintained by people and goes
stale. A posture tool reports what it computed from another system. Only a fairly direct source,
such as a cloud provider's own API describing its assets, should be presumed legitimate, and then
only for what it directly describes.

One function of the tool is to denote where sources disagree and to merge the metadata they agree
on. Another is to identify what is ephemeral: instances that exist for minutes must be shown as
such and must not be lost.

## Decision

### Claims

1. **Every attribute is a claim:** a value, the feed that asserted it, and when it was observed.
   Feeds never overwrite each other. An entity is the set of claims about it.
2. **Authority is per attribute type, not per source.** A control plane is authoritative for
   existence and configuration; a runtime sensor for what ran; a declared record for ownership.
3. **A direct source is authoritative for what it describes at the time it was read,** and no
   further. Labels and tags inside a control plane are still entered by people.
4. **One record can carry mixed authority.** A host record has sensor-observed fields and
   operator-entered fields; authority is set per attribute.
5. **Corroboration counts independent observations.** Two feeds agree independently only if
   neither is derived from the other and they do not share a collection mechanism. A derived
   analyzer agreeing with the control plane it reads is one observation, not two.

### Discrepancies

6. **A discrepancy is a first-class object,** drawn and listed, never resolved silently. Kinds:

   | Kind | Meaning |
   |---|---|
   | Existence: unregistered | Observed by a direct source, absent from declared records |
   | Existence: ghost | Declared, not observed by any direct source |
   | Attribute conflict | Two feeds assert different values for the same attribute |
   | Staleness | A claim older than its feed's expected refresh interval |
   | Coverage gap | An asset that a class of feed should see and does not, such as a host with no sensor |

7. **Merge:** where independent feeds agree, the value is shown as agreed, with its corroboration
   count. Where they conflict, the authority rule selects the displayed value and the conflict
   stays visible with every competing claim.
8. **A person's adjudication is another claim,** with author and date. It does not delete the
   claims it overrules.
9. **Corrections export.** The page can export the discrepancies and adjudications as a file, for
   a person to take back to the source systems. Topoyaki itself writes to nothing (ADR 0001).
   The export format gets its own decision record.

### Ephemeral assets

10. **Identify ephemerality from lifecycle signals** in the data: membership of a scaling group,
    an owning controller, a preemptible or serverless type, and observed lifetime.
11. **Two tiers.** A stable logical workload, and short-lived instances with a start and an end.
    Findings and detections attach to the instance and roll up to the workload.
12. **Nothing is deleted.** An instance that has ended is kept and drawn as ended.
13. **Identity is time-bounded.** Addresses and hostnames are reused. An address resolves to an
    asset only together with a time.

### For language models

14. **Every fact returned as text carries its source, its age and whether it is disputed,** so a
    stale declared record cannot be presented as ground truth.

## Alternatives considered

- **Last write wins.** Rejected: it hides exactly the disagreements the tool exists to show.
- **Trust ranked per source.** Rejected: no source is uniformly reliable across attribute types.
- **Count every agreeing feed as corroboration.** Rejected: derived feeds and feeds sharing an
  agent would inflate confidence.
- **Drop ended instances.** Rejected: an investigation needs the instance that existed for nine
  minutes last week.

## Consequences

- The model is larger than a plain node and edge list: every value has provenance.
- Reconciliation runs in the engine, in the browser, over the loaded data.
- The feed descriptions from ADR 0001 (direct or derived, collection mechanism, refresh interval)
  are required inputs. Without them, independence and staleness cannot be judged.
